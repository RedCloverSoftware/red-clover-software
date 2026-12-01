// An error page must not initialize Payload or recursively invoke an auth guard.
export const metadata = { title: 'Not found · Red Clover CMS' }

export default function NotFound() {
  return <main><h1>Not found</h1></main>
}
