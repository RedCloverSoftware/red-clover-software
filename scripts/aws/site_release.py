"""Build with public inputs, validate static release bytes, and verify the CDN."""
import hashlib
from html.parser import HTMLParser
import json
import os
import re
import time
import urllib.request

import deploy as d
from release_source import source_hash

MARKER = '.red-clover/site-release'
PUBLIC_KEYS = ('CMS_URL', 'PUBLIC_CMS_URL', 'CMS_REQUIRED', 'PUBLIC_SITE_URL',
               'PUBLIC_RECAPTCHA_SITE_KEY', 'PUBLIC_GTM_ID', 'PUBLIC_GA4_MEASUREMENT_ID')


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.forms = []
        self.assets = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'form' and 'data-contact-form' in values:
            self.forms.append(values)
        key = {'link': 'href', 'script': 'src'}.get(tag)
        url = values.get(key) if key else None
        if url and re.fullmatch(r'/_astro/[A-Za-z0-9_.-]+\.(?:js|css|mjs)', url):
            self.assets.append(url)


def build(public):
    if set(public) != set(PUBLIC_KEYS) or public['CMS_REQUIRED'] != 'true':
        raise RuntimeError('Expected the complete public site build configuration.')
    d.run(['pnpm', 'build:site'], env={**d.build_process_environment(), **public})
    return validate(d.ROOT / 'apps/site/dist', public)


def validate(dist, public):
    home = Document()
    home.feed((dist / 'index.html').read_text(encoding='utf-8'))
    contact = Document()
    contact.feed((dist / 'contact-us/index.html').read_text(encoding='utf-8'))
    if not contact.forms or not all(
        form.get('action') == public['CMS_URL'] + '/api/contact'
        and (form.get('method') or '').lower() == 'post'
        and form.get('data-recaptcha-required') == 'true'
        and form.get('data-recaptcha-site-key') == public['PUBLIC_RECAPTCHA_SITE_KEY']
        for form in contact.forms
    ):
        raise RuntimeError('Published /contact-us needs a POST Contact Form using the production CMS and site key.')
    asset = next((path for path in home.assets + contact.assets if (dist / path[1:]).is_file()), None)
    if not asset or not (dist / 'sitemap-index.xml').is_file():
        raise RuntimeError('Static release is missing its sitemap or a linked Astro asset.')
    if (dist / '.red-clover').exists() or any(p.is_symlink() for p in dist.rglob('*')):
        raise RuntimeError('Reserved release path or symlink in static output.')
    return {'/': dist / 'index.html', '/contact-us': dist / 'contact-us/index.html',
            '/sitemap-index.xml': dist / 'sitemap-index.xml', asset: dist / asset[1:]}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def read_response(url, limit):
    request = urllib.request.Request(url, headers={'Accept-Encoding': 'identity'})
    with urllib.request.build_opener(NoRedirect).open(request, timeout=15) as response:
        if response.status != 200 or response.geturl() != url:
            raise RuntimeError(f'Unexpected HTTP response from {url}')
        return response.read(limit + 1)


def health(out):
    url = d.cms_url(out) + '/api/health'
    data = json.loads(read_response(url, 1024))
    if not isinstance(data, dict) or data.get('ok') is not True:
        raise RuntimeError(f'CMS database health check failed at {url}')


def smoke(origin, paths):
    for route, file in paths.items():
        expected = file.read_bytes()
        for attempt in range(5):
            try:
                if read_response(origin + route, len(expected)) != expected:
                    raise RuntimeError('The response bytes differ from the release artifact.')
                break
            except (OSError, RuntimeError) as error:
                if attempt == 4:
                    raise RuntimeError(f'Public release verification failed at {origin}{route}: {error}') from error
                time.sleep(5)
        print(f'Verified {origin}{route} {hashlib.sha256(expected).hexdigest()}', flush=True)


def fingerprint(out):
    # Include public stack configuration so changed tracking/CAPTCHA IDs republish.
    public = public_config(out)
    return hashlib.sha256((source_hash(d.ROOT, site=True) + json.dumps(public, sort_keys=True)).encode()).hexdigest()


def public_config(out):
    env = d.site_build_environment(out)
    return {key: env[key] for key in PUBLIC_KEYS}


def upload(out, dist, origin):
    paths = validate(dist, public_config(out))
    bucket = 's3://' + out['SiteBucketName']
    d.run(['aws', 's3', 'sync', str(dist / '_astro') + '/', bucket + '/_astro/', '--cache-control', 'public,max-age=31536000,immutable', '--only-show-errors'])
    d.run(['aws', 's3', 'sync', str(dist) + '/', bucket + '/', '--delete', '--exclude', '_astro/*', '--exclude', '.red-clover/*', '--cache-control', 'no-cache,max-age=0,must-revalidate', '--only-show-errors'])
    invalidation = d.aws('cloudfront', 'create-invalidation', '--distribution-id', out['SiteDistributionId'], '--paths', '/*')['Invalidation']['Id']
    d.aws('cloudfront', 'wait', 'invalidation-completed', '--distribution-id', out['SiteDistributionId'], '--id', invalidation)
    smoke(origin, paths)
    if origin == 'https://' + d.DOMAIN:
        d.aws('s3api', 'put-object', '--bucket', out['SiteBucketName'], '--key', MARKER, '--metadata', 'source=' + fingerprint(out), '--cache-control', 'no-store')
    return invalidation


def publish_existing_destination():
    """Compatibility with deploy-site.sh callers that supply a bucket and distribution."""
    from ci_common import configure
    bucket, distribution = os.environ['SITE_BUCKET'], os.environ['CF_DISTRIBUTION_ID']
    profile = os.environ.get('AWS_PROFILE', 'saas-admin')
    requested = os.environ.get('RED_CLOVER_STACK_NAME')
    configure(requested or 'RedCloverWebsiteStack', os.environ.get('AWS_REGION', 'us-east-1'), profile)
    rows = d.aws('cloudformation', 'describe-stack-resources', '--physical-resource-id', bucket)['StackResources']
    matches = [row for row in rows if row['ResourceType'] == 'AWS::S3::Bucket' and row['PhysicalResourceId'] == bucket]
    if len(matches) != 1 or (requested and requested != matches[0]['StackName']):
        raise RuntimeError('Unable to verify the stack owning the requested site bucket.')
    configure(matches[0]['StackName'], d.REGION, profile)
    out = d.outputs()
    if out['SiteBucketName'] != bucket or out['SiteDistributionId'] != distribution or d.stack()['StackId'] != matches[0]['StackId']:
        raise RuntimeError('Bucket and distribution must be the verified outputs of the same project stack.')
    d.publish(stage_only=not d.aliases_enabled(d.stack()), manage_dns=False)


if __name__ == '__main__':
    publish_existing_destination()
