import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_prose_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_features_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_features_variant" AS ENUM('default', 'feature');
  CREATE TYPE "public"."enum_pages_blocks_steps_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_stats_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_faq_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_callout_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_gallery_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_gallery_gallery_mode" AS ENUM('site', 'images', 'sheet', 'inherit');
  CREATE TYPE "public"."enum_pages_blocks_gallery_gallery_direction" AS ENUM('horizontal', 'vertical');
  CREATE TYPE "public"."enum_pages_blocks_service_cards_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_service_cards_service_mode" AS ENUM('all', 'selected');
  CREATE TYPE "public"."enum_pages_blocks_products_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_case_studies_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_posts_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_studio_notes_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_blocks_studio_notes_notes_source" AS ENUM('shared', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_contact_form_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_pages_portfolio_gallery_mode" AS ENUM('inherit', 'site', 'images', 'sheet');
  CREATE TYPE "public"."enum_pages_portfolio_gallery_direction" AS ENUM('horizontal', 'vertical');
  CREATE TYPE "public"."enum__pages_v_blocks_prose_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_features_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_features_variant" AS ENUM('default', 'feature');
  CREATE TYPE "public"."enum__pages_v_blocks_steps_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_stats_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_faq_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_callout_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_gallery_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_gallery_gallery_mode" AS ENUM('site', 'images', 'sheet', 'inherit');
  CREATE TYPE "public"."enum__pages_v_blocks_gallery_gallery_direction" AS ENUM('horizontal', 'vertical');
  CREATE TYPE "public"."enum__pages_v_blocks_service_cards_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_service_cards_service_mode" AS ENUM('all', 'selected');
  CREATE TYPE "public"."enum__pages_v_blocks_products_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_case_studies_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_posts_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_studio_notes_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_blocks_studio_notes_notes_source" AS ENUM('shared', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_contact_form_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_portfolio_gallery_mode" AS ENUM('inherit', 'site', 'images', 'sheet');
  CREATE TYPE "public"."enum__pages_v_version_portfolio_gallery_direction" AS ENUM('horizontal', 'vertical');
  CREATE TYPE "public"."enum_case_studies_blocks_prose_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_features_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_features_variant" AS ENUM('default', 'feature');
  CREATE TYPE "public"."enum_case_studies_blocks_steps_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_stats_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_faq_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_callout_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_gallery_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_gallery_gallery_mode" AS ENUM('site', 'images', 'sheet', 'inherit');
  CREATE TYPE "public"."enum_case_studies_blocks_gallery_gallery_direction" AS ENUM('horizontal', 'vertical');
  CREATE TYPE "public"."enum_case_studies_blocks_service_cards_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_service_cards_service_mode" AS ENUM('all', 'selected');
  CREATE TYPE "public"."enum_case_studies_blocks_products_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_case_studies_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_posts_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_studio_notes_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_blocks_studio_notes_notes_source" AS ENUM('shared', 'custom');
  CREATE TYPE "public"."enum_case_studies_blocks_contact_form_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_case_studies_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_posts_blocks_prose_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_features_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_features_variant" AS ENUM('default', 'feature');
  CREATE TYPE "public"."enum_posts_blocks_steps_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_stats_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_faq_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_callout_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_gallery_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_gallery_gallery_mode" AS ENUM('site', 'images', 'sheet', 'inherit');
  CREATE TYPE "public"."enum_posts_blocks_gallery_gallery_direction" AS ENUM('horizontal', 'vertical');
  CREATE TYPE "public"."enum_posts_blocks_service_cards_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_service_cards_service_mode" AS ENUM('all', 'selected');
  CREATE TYPE "public"."enum_posts_blocks_products_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_case_studies_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_posts_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_studio_notes_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_blocks_studio_notes_notes_source" AS ENUM('shared', 'custom');
  CREATE TYPE "public"."enum_posts_blocks_contact_form_theme" AS ENUM('paper', 'ink');
  CREATE TYPE "public"."enum_posts_status" AS ENUM('draft', 'published');
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"prefix" varchar DEFAULT '',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "pages_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"url" varchar
  );
  
  CREATE TABLE "pages_modules_studio_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_work_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_work_aside_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_accessibility_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_services_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_fast_card_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_process_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_notes_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_agency_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_products_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_stories_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_contact_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_location_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_brainstorm_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_fast_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_essentials_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_closing_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_details_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_method_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_empty_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_ticker" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar
  );
  
  CREATE TABLE "pages_modules_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"url" varchar
  );
  
  CREATE TABLE "pages_portfolio_gallery_slides" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"alt" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "pages_blocks_prose" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_prose_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_features_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "pages_blocks_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_features_theme" DEFAULT 'paper',
  	"variant" "enum_pages_blocks_features_variant" DEFAULT 'default',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_steps_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "pages_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_steps_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_stats_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "pages_blocks_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_stats_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar
  );
  
  CREATE TABLE "pages_blocks_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_faq_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_callout_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_gallery_gallery_slides" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"alt" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "pages_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_gallery_theme" DEFAULT 'paper',
  	"gallery_mode" "enum_pages_blocks_gallery_gallery_mode" DEFAULT 'site',
  	"gallery_sheet_id" integer,
  	"gallery_direction" "enum_pages_blocks_gallery_gallery_direction" DEFAULT 'horizontal',
  	"gallery_offset_px" numeric,
  	"gallery_crop_width_px" numeric,
  	"gallery_crop_height_px" numeric,
  	"inherit_home_gallery" boolean,
  	"show_teasers" boolean DEFAULT false,
  	"aside_eyebrow" varchar,
  	"aside_heading" varchar,
  	"aside_lede" varchar,
  	"aside_body" varchar,
  	"aside_label" varchar,
  	"aside_href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_service_cards_service_paths" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"pathname" varchar
  );
  
  CREATE TABLE "pages_blocks_service_cards_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "pages_blocks_service_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_service_cards_theme" DEFAULT 'paper',
  	"service_mode" "enum_pages_blocks_service_cards_service_mode" DEFAULT 'all',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_products_products_technical_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar
  );
  
  CREATE TABLE "pages_blocks_products_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"story" varchar,
  	"image_id" integer,
  	"external_url" varchar
  );
  
  CREATE TABLE "pages_blocks_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_products_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_case_studies" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_case_studies_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_posts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_posts_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_studio_notes_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"caption" varchar,
  	"post_url" varchar
  );
  
  CREATE TABLE "pages_blocks_studio_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_studio_notes_theme" DEFAULT 'paper',
  	"notes_source" "enum_pages_blocks_studio_notes_notes_source" DEFAULT 'shared',
  	"compact" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_contact_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_pages_blocks_contact_form_theme" DEFAULT 'paper',
  	"submit_label" varchar DEFAULT 'Send message',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_ticker_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar
  );
  
  CREATE TABLE "pages_blocks_ticker" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_showcase_technical_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar
  );
  
  CREATE TABLE "pages_showcase" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"story" varchar,
  	"image_id" integer,
  	"external_url" varchar
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"pathname" varchar,
  	"status" "enum_pages_status",
  	"eyebrow" varchar,
  	"headline" varchar,
  	"lede" varchar,
  	"primary_label" varchar,
  	"primary_href" varchar,
  	"lead_image_id" integer,
  	"show_hero" boolean DEFAULT true,
  	"service_card_heading" varchar,
  	"service_card_description" varchar,
  	"service_card_label" varchar,
  	"service_card_hidden" boolean DEFAULT false,
  	"service_card_order" numeric DEFAULT 0,
  	"layout_version" numeric,
  	"modules_studio_eyebrow" varchar,
  	"modules_studio_heading" varchar,
  	"modules_studio_lede" varchar,
  	"modules_studio_body" varchar,
  	"modules_studio_label" varchar,
  	"modules_studio_href" varchar,
  	"modules_work_eyebrow" varchar,
  	"modules_work_heading" varchar,
  	"modules_work_lede" varchar,
  	"modules_work_body" varchar,
  	"modules_work_label" varchar,
  	"modules_work_href" varchar,
  	"modules_work_aside_eyebrow" varchar,
  	"modules_work_aside_heading" varchar,
  	"modules_work_aside_lede" varchar,
  	"modules_work_aside_body" varchar,
  	"modules_work_aside_label" varchar,
  	"modules_work_aside_href" varchar,
  	"modules_accessibility_eyebrow" varchar,
  	"modules_accessibility_heading" varchar,
  	"modules_accessibility_lede" varchar,
  	"modules_accessibility_body" varchar,
  	"modules_accessibility_label" varchar,
  	"modules_accessibility_href" varchar,
  	"modules_services_eyebrow" varchar,
  	"modules_services_heading" varchar,
  	"modules_services_lede" varchar,
  	"modules_services_body" varchar,
  	"modules_services_label" varchar,
  	"modules_services_href" varchar,
  	"modules_fast_card_eyebrow" varchar,
  	"modules_fast_card_heading" varchar,
  	"modules_fast_card_lede" varchar,
  	"modules_fast_card_body" varchar,
  	"modules_fast_card_label" varchar,
  	"modules_fast_card_href" varchar,
  	"modules_process_eyebrow" varchar,
  	"modules_process_heading" varchar,
  	"modules_process_lede" varchar,
  	"modules_process_body" varchar,
  	"modules_process_label" varchar,
  	"modules_process_href" varchar,
  	"modules_notes_eyebrow" varchar,
  	"modules_notes_heading" varchar,
  	"modules_notes_lede" varchar,
  	"modules_notes_body" varchar,
  	"modules_notes_label" varchar,
  	"modules_notes_href" varchar,
  	"modules_agency_eyebrow" varchar,
  	"modules_agency_heading" varchar,
  	"modules_agency_lede" varchar,
  	"modules_agency_body" varchar,
  	"modules_agency_label" varchar,
  	"modules_agency_href" varchar,
  	"modules_products_eyebrow" varchar,
  	"modules_products_heading" varchar,
  	"modules_products_lede" varchar,
  	"modules_products_body" varchar,
  	"modules_products_label" varchar,
  	"modules_products_href" varchar,
  	"modules_stories_eyebrow" varchar,
  	"modules_stories_heading" varchar,
  	"modules_stories_lede" varchar,
  	"modules_stories_body" varchar,
  	"modules_stories_label" varchar,
  	"modules_stories_href" varchar,
  	"modules_contact_eyebrow" varchar,
  	"modules_contact_heading" varchar,
  	"modules_contact_lede" varchar,
  	"modules_contact_body" varchar,
  	"modules_contact_label" varchar,
  	"modules_contact_href" varchar,
  	"modules_location_eyebrow" varchar,
  	"modules_location_heading" varchar,
  	"modules_location_lede" varchar,
  	"modules_location_body" varchar,
  	"modules_location_label" varchar,
  	"modules_location_href" varchar,
  	"modules_brainstorm_eyebrow" varchar,
  	"modules_brainstorm_heading" varchar,
  	"modules_brainstorm_lede" varchar,
  	"modules_brainstorm_body" varchar,
  	"modules_brainstorm_label" varchar,
  	"modules_brainstorm_href" varchar,
  	"modules_fast_eyebrow" varchar,
  	"modules_fast_heading" varchar,
  	"modules_fast_lede" varchar,
  	"modules_fast_body" varchar,
  	"modules_fast_label" varchar,
  	"modules_fast_href" varchar,
  	"modules_essentials_eyebrow" varchar,
  	"modules_essentials_heading" varchar,
  	"modules_essentials_lede" varchar,
  	"modules_essentials_body" varchar,
  	"modules_essentials_label" varchar,
  	"modules_essentials_href" varchar,
  	"modules_closing_eyebrow" varchar,
  	"modules_closing_heading" varchar,
  	"modules_closing_lede" varchar,
  	"modules_closing_body" varchar,
  	"modules_closing_label" varchar,
  	"modules_closing_href" varchar,
  	"modules_details_eyebrow" varchar,
  	"modules_details_heading" varchar,
  	"modules_details_lede" varchar,
  	"modules_details_body" varchar,
  	"modules_details_label" varchar,
  	"modules_details_href" varchar,
  	"modules_method_eyebrow" varchar,
  	"modules_method_heading" varchar,
  	"modules_method_lede" varchar,
  	"modules_method_body" varchar,
  	"modules_method_label" varchar,
  	"modules_method_href" varchar,
  	"modules_empty_eyebrow" varchar,
  	"modules_empty_heading" varchar,
  	"modules_empty_lede" varchar,
  	"modules_empty_body" varchar,
  	"modules_empty_label" varchar,
  	"modules_empty_href" varchar,
  	"portfolio_gallery_mode" "enum_pages_portfolio_gallery_mode" DEFAULT 'inherit',
  	"portfolio_gallery_sheet_id" integer,
  	"portfolio_gallery_direction" "enum_pages_portfolio_gallery_direction" DEFAULT 'horizontal',
  	"portfolio_gallery_offset_px" numeric,
  	"portfolio_gallery_crop_width_px" numeric,
  	"portfolio_gallery_crop_height_px" numeric,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"share_image_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_pages_v_version_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_studio_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_work_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_work_aside_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_accessibility_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_services_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_fast_card_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_process_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_notes_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_agency_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_products_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_stories_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_contact_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_location_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_brainstorm_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_fast_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_essentials_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_closing_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_details_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_method_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_empty_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_ticker" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_modules_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_portfolio_gallery_slides" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"alt" varchar,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_prose" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_prose_theme" DEFAULT 'paper',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_features_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_features_theme" DEFAULT 'paper',
  	"variant" "enum__pages_v_blocks_features_variant" DEFAULT 'default',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_steps_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_steps_theme" DEFAULT 'paper',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_stats_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_stats_theme" DEFAULT 'paper',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_faq_theme" DEFAULT 'paper',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_callout_theme" DEFAULT 'paper',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_gallery_gallery_slides" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"alt" varchar,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_gallery_theme" DEFAULT 'paper',
  	"gallery_mode" "enum__pages_v_blocks_gallery_gallery_mode" DEFAULT 'site',
  	"gallery_sheet_id" integer,
  	"gallery_direction" "enum__pages_v_blocks_gallery_gallery_direction" DEFAULT 'horizontal',
  	"gallery_offset_px" numeric,
  	"gallery_crop_width_px" numeric,
  	"gallery_crop_height_px" numeric,
  	"inherit_home_gallery" boolean,
  	"show_teasers" boolean DEFAULT false,
  	"aside_eyebrow" varchar,
  	"aside_heading" varchar,
  	"aside_lede" varchar,
  	"aside_body" varchar,
  	"aside_label" varchar,
  	"aside_href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_service_cards_service_paths" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"pathname" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_service_cards_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_service_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_service_cards_theme" DEFAULT 'paper',
  	"service_mode" "enum__pages_v_blocks_service_cards_service_mode" DEFAULT 'all',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_products_products_technical_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_products_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"story" varchar,
  	"image_id" integer,
  	"external_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_products_theme" DEFAULT 'paper',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_case_studies" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_case_studies_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_posts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_posts_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_studio_notes_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"caption" varchar,
  	"post_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_studio_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_studio_notes_theme" DEFAULT 'paper',
  	"notes_source" "enum__pages_v_blocks_studio_notes_notes_source" DEFAULT 'shared',
  	"compact" boolean DEFAULT false,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_contact_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum__pages_v_blocks_contact_form_theme" DEFAULT 'paper',
  	"submit_label" varchar DEFAULT 'Send message',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_ticker_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_ticker" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_version_showcase_technical_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_showcase" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"story" varchar,
  	"image_id" integer,
  	"external_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_pathname" varchar,
  	"version_status" "enum__pages_v_version_status",
  	"version_eyebrow" varchar,
  	"version_headline" varchar,
  	"version_lede" varchar,
  	"version_primary_label" varchar,
  	"version_primary_href" varchar,
  	"version_lead_image_id" integer,
  	"version_show_hero" boolean DEFAULT true,
  	"version_service_card_heading" varchar,
  	"version_service_card_description" varchar,
  	"version_service_card_label" varchar,
  	"version_service_card_hidden" boolean DEFAULT false,
  	"version_service_card_order" numeric DEFAULT 0,
  	"version_layout_version" numeric,
  	"version_modules_studio_eyebrow" varchar,
  	"version_modules_studio_heading" varchar,
  	"version_modules_studio_lede" varchar,
  	"version_modules_studio_body" varchar,
  	"version_modules_studio_label" varchar,
  	"version_modules_studio_href" varchar,
  	"version_modules_work_eyebrow" varchar,
  	"version_modules_work_heading" varchar,
  	"version_modules_work_lede" varchar,
  	"version_modules_work_body" varchar,
  	"version_modules_work_label" varchar,
  	"version_modules_work_href" varchar,
  	"version_modules_work_aside_eyebrow" varchar,
  	"version_modules_work_aside_heading" varchar,
  	"version_modules_work_aside_lede" varchar,
  	"version_modules_work_aside_body" varchar,
  	"version_modules_work_aside_label" varchar,
  	"version_modules_work_aside_href" varchar,
  	"version_modules_accessibility_eyebrow" varchar,
  	"version_modules_accessibility_heading" varchar,
  	"version_modules_accessibility_lede" varchar,
  	"version_modules_accessibility_body" varchar,
  	"version_modules_accessibility_label" varchar,
  	"version_modules_accessibility_href" varchar,
  	"version_modules_services_eyebrow" varchar,
  	"version_modules_services_heading" varchar,
  	"version_modules_services_lede" varchar,
  	"version_modules_services_body" varchar,
  	"version_modules_services_label" varchar,
  	"version_modules_services_href" varchar,
  	"version_modules_fast_card_eyebrow" varchar,
  	"version_modules_fast_card_heading" varchar,
  	"version_modules_fast_card_lede" varchar,
  	"version_modules_fast_card_body" varchar,
  	"version_modules_fast_card_label" varchar,
  	"version_modules_fast_card_href" varchar,
  	"version_modules_process_eyebrow" varchar,
  	"version_modules_process_heading" varchar,
  	"version_modules_process_lede" varchar,
  	"version_modules_process_body" varchar,
  	"version_modules_process_label" varchar,
  	"version_modules_process_href" varchar,
  	"version_modules_notes_eyebrow" varchar,
  	"version_modules_notes_heading" varchar,
  	"version_modules_notes_lede" varchar,
  	"version_modules_notes_body" varchar,
  	"version_modules_notes_label" varchar,
  	"version_modules_notes_href" varchar,
  	"version_modules_agency_eyebrow" varchar,
  	"version_modules_agency_heading" varchar,
  	"version_modules_agency_lede" varchar,
  	"version_modules_agency_body" varchar,
  	"version_modules_agency_label" varchar,
  	"version_modules_agency_href" varchar,
  	"version_modules_products_eyebrow" varchar,
  	"version_modules_products_heading" varchar,
  	"version_modules_products_lede" varchar,
  	"version_modules_products_body" varchar,
  	"version_modules_products_label" varchar,
  	"version_modules_products_href" varchar,
  	"version_modules_stories_eyebrow" varchar,
  	"version_modules_stories_heading" varchar,
  	"version_modules_stories_lede" varchar,
  	"version_modules_stories_body" varchar,
  	"version_modules_stories_label" varchar,
  	"version_modules_stories_href" varchar,
  	"version_modules_contact_eyebrow" varchar,
  	"version_modules_contact_heading" varchar,
  	"version_modules_contact_lede" varchar,
  	"version_modules_contact_body" varchar,
  	"version_modules_contact_label" varchar,
  	"version_modules_contact_href" varchar,
  	"version_modules_location_eyebrow" varchar,
  	"version_modules_location_heading" varchar,
  	"version_modules_location_lede" varchar,
  	"version_modules_location_body" varchar,
  	"version_modules_location_label" varchar,
  	"version_modules_location_href" varchar,
  	"version_modules_brainstorm_eyebrow" varchar,
  	"version_modules_brainstorm_heading" varchar,
  	"version_modules_brainstorm_lede" varchar,
  	"version_modules_brainstorm_body" varchar,
  	"version_modules_brainstorm_label" varchar,
  	"version_modules_brainstorm_href" varchar,
  	"version_modules_fast_eyebrow" varchar,
  	"version_modules_fast_heading" varchar,
  	"version_modules_fast_lede" varchar,
  	"version_modules_fast_body" varchar,
  	"version_modules_fast_label" varchar,
  	"version_modules_fast_href" varchar,
  	"version_modules_essentials_eyebrow" varchar,
  	"version_modules_essentials_heading" varchar,
  	"version_modules_essentials_lede" varchar,
  	"version_modules_essentials_body" varchar,
  	"version_modules_essentials_label" varchar,
  	"version_modules_essentials_href" varchar,
  	"version_modules_closing_eyebrow" varchar,
  	"version_modules_closing_heading" varchar,
  	"version_modules_closing_lede" varchar,
  	"version_modules_closing_body" varchar,
  	"version_modules_closing_label" varchar,
  	"version_modules_closing_href" varchar,
  	"version_modules_details_eyebrow" varchar,
  	"version_modules_details_heading" varchar,
  	"version_modules_details_lede" varchar,
  	"version_modules_details_body" varchar,
  	"version_modules_details_label" varchar,
  	"version_modules_details_href" varchar,
  	"version_modules_method_eyebrow" varchar,
  	"version_modules_method_heading" varchar,
  	"version_modules_method_lede" varchar,
  	"version_modules_method_body" varchar,
  	"version_modules_method_label" varchar,
  	"version_modules_method_href" varchar,
  	"version_modules_empty_eyebrow" varchar,
  	"version_modules_empty_heading" varchar,
  	"version_modules_empty_lede" varchar,
  	"version_modules_empty_body" varchar,
  	"version_modules_empty_label" varchar,
  	"version_modules_empty_href" varchar,
  	"version_portfolio_gallery_mode" "enum__pages_v_version_portfolio_gallery_mode" DEFAULT 'inherit',
  	"version_portfolio_gallery_sheet_id" integer,
  	"version_portfolio_gallery_direction" "enum__pages_v_version_portfolio_gallery_direction" DEFAULT 'horizontal',
  	"version_portfolio_gallery_offset_px" numeric,
  	"version_portfolio_gallery_crop_width_px" numeric,
  	"version_portfolio_gallery_crop_height_px" numeric,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_share_image_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "case_studies_blocks_prose" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_prose_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_features_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "case_studies_blocks_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_features_theme" DEFAULT 'paper',
  	"variant" "enum_case_studies_blocks_features_variant" DEFAULT 'default',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_steps_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "case_studies_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_steps_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_stats_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "case_studies_blocks_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_stats_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL
  );
  
  CREATE TABLE "case_studies_blocks_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_faq_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_callout_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_gallery_gallery_slides" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"alt" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "case_studies_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_gallery_theme" DEFAULT 'paper',
  	"gallery_mode" "enum_case_studies_blocks_gallery_gallery_mode" DEFAULT 'site' NOT NULL,
  	"gallery_sheet_id" integer,
  	"gallery_direction" "enum_case_studies_blocks_gallery_gallery_direction" DEFAULT 'horizontal',
  	"gallery_offset_px" numeric,
  	"gallery_crop_width_px" numeric,
  	"gallery_crop_height_px" numeric,
  	"inherit_home_gallery" boolean,
  	"show_teasers" boolean DEFAULT false,
  	"aside_eyebrow" varchar,
  	"aside_heading" varchar,
  	"aside_lede" varchar,
  	"aside_body" varchar,
  	"aside_label" varchar,
  	"aside_href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_service_cards_service_paths" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"pathname" varchar
  );
  
  CREATE TABLE "case_studies_blocks_service_cards_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "case_studies_blocks_service_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_service_cards_theme" DEFAULT 'paper',
  	"service_mode" "enum_case_studies_blocks_service_cards_service_mode" DEFAULT 'all',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_products_products_technical_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "case_studies_blocks_products_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"story" varchar,
  	"image_id" integer,
  	"external_url" varchar
  );
  
  CREATE TABLE "case_studies_blocks_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_products_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_case_studies" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_case_studies_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_posts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_posts_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_studio_notes_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"caption" varchar,
  	"post_url" varchar
  );
  
  CREATE TABLE "case_studies_blocks_studio_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_studio_notes_theme" DEFAULT 'paper',
  	"notes_source" "enum_case_studies_blocks_studio_notes_notes_source" DEFAULT 'shared',
  	"compact" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_contact_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_case_studies_blocks_contact_form_theme" DEFAULT 'paper',
  	"submit_label" varchar DEFAULT 'Send message',
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies_blocks_ticker_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "case_studies_blocks_ticker" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "case_studies" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"status" "enum_case_studies_status" DEFAULT 'draft' NOT NULL,
  	"show_hero" boolean DEFAULT true,
  	"show_facts" boolean DEFAULT true,
  	"show_meta" boolean DEFAULT false,
  	"author_name" varchar,
  	"topic" varchar,
  	"legacy_post_id" varchar,
  	"legacy_post_slug" varchar,
  	"layout_version" numeric,
  	"name_withheld" boolean DEFAULT false,
  	"client_name" varchar,
  	"client_logo_id" integer,
  	"sector" varchar,
  	"summary" varchar NOT NULL,
  	"facts_scope" varchar,
  	"facts_stack" varchar,
  	"facts_timeline" varchar,
  	"facts_team" varchar,
  	"lead_image_id" integer,
  	"brief" varchar,
  	"stuck" varchar,
  	"changed" varchar,
  	"hand_over" varchar,
  	"metrics_note" varchar,
  	"published_at" timestamp(3) with time zone NOT NULL,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"share_image_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "posts_blocks_prose" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_prose_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_features_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "posts_blocks_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_features_theme" DEFAULT 'paper',
  	"variant" "enum_posts_blocks_features_variant" DEFAULT 'default',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_steps_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "posts_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_steps_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_stats_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "posts_blocks_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_stats_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL
  );
  
  CREATE TABLE "posts_blocks_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_faq_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_callout_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_gallery_gallery_slides" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"alt" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "posts_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_gallery_theme" DEFAULT 'paper',
  	"gallery_mode" "enum_posts_blocks_gallery_gallery_mode" DEFAULT 'site' NOT NULL,
  	"gallery_sheet_id" integer,
  	"gallery_direction" "enum_posts_blocks_gallery_gallery_direction" DEFAULT 'horizontal',
  	"gallery_offset_px" numeric,
  	"gallery_crop_width_px" numeric,
  	"gallery_crop_height_px" numeric,
  	"inherit_home_gallery" boolean,
  	"show_teasers" boolean DEFAULT false,
  	"aside_eyebrow" varchar,
  	"aside_heading" varchar,
  	"aside_lede" varchar,
  	"aside_body" varchar,
  	"aside_label" varchar,
  	"aside_href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_service_cards_service_paths" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"pathname" varchar
  );
  
  CREATE TABLE "posts_blocks_service_cards_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"description" varchar,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "posts_blocks_service_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_service_cards_theme" DEFAULT 'paper',
  	"service_mode" "enum_posts_blocks_service_cards_service_mode" DEFAULT 'all',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_products_products_technical_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "posts_blocks_products_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"story" varchar,
  	"image_id" integer,
  	"external_url" varchar
  );
  
  CREATE TABLE "posts_blocks_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_products_theme" DEFAULT 'paper',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_case_studies" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_case_studies_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_posts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_posts_theme" DEFAULT 'paper',
  	"limit" numeric DEFAULT 0,
  	"empty_heading" varchar,
  	"empty_body" varchar,
  	"action_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_studio_notes_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"caption" varchar,
  	"post_url" varchar
  );
  
  CREATE TABLE "posts_blocks_studio_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_studio_notes_theme" DEFAULT 'paper',
  	"notes_source" "enum_posts_blocks_studio_notes_notes_source" DEFAULT 'shared',
  	"compact" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_contact_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"intro" varchar,
  	"body" varchar,
  	"label" varchar,
  	"href" varchar,
  	"anchor" varchar,
  	"theme" "enum_posts_blocks_contact_form_theme" DEFAULT 'paper',
  	"submit_label" varchar DEFAULT 'Send message',
  	"block_name" varchar
  );
  
  CREATE TABLE "posts_blocks_ticker_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "posts_blocks_ticker" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "posts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"case_study_migrated_at" timestamp(3) with time zone,
  	"case_study_target_id" varchar,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"status" "enum_posts_status" DEFAULT 'draft' NOT NULL,
  	"show_hero" boolean DEFAULT true,
  	"show_meta" boolean DEFAULT true,
  	"layout_version" numeric,
  	"topic" varchar,
  	"excerpt" varchar NOT NULL,
  	"author_name" varchar DEFAULT 'Red Clover Software',
  	"published_at" timestamp(3) with time zone NOT NULL,
  	"hero_image_id" integer,
  	"body" varchar,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"share_image_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "contact_rate_limits" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"bucket" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "content_imports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"fingerprint" varchar NOT NULL,
  	"source_created_at" timestamp(3) with time zone NOT NULL,
  	"finished_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"media_id" integer,
  	"pages_id" integer,
  	"case_studies_id" integer,
  	"posts_id" integer,
  	"contact_rate_limits_id" integer,
  	"content_imports_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "header_navigation" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"page_id" integer,
  	"url" varchar,
  	"label" varchar,
  	"title" varchar
  );
  
  CREATE TABLE "header" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"brand_text" varchar DEFAULT 'Red Clover Software',
  	"brand_aria_label" varchar DEFAULT 'Red Clover Software, home',
  	"fast_lane_link_page_id" integer,
  	"fast_lane_link_url" varchar,
  	"fast_lane_link_label" varchar,
  	"fast_lane_link_title" varchar,
  	"contact_link_page_id" integer,
  	"contact_link_url" varchar,
  	"contact_link_label" varchar,
  	"contact_link_title" varchar,
  	"mobile_fast_lane_label" varchar DEFAULT 'Fast lane',
  	"mobile_contact_label" varchar DEFAULT 'Contact',
  	"menu_label" varchar DEFAULT 'Menu',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "footer_columns_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"page_id" integer,
  	"url" varchar,
  	"label" varchar,
  	"title" varchar
  );
  
  CREATE TABLE "footer_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"body" varchar,
  	"show_social_links" boolean DEFAULT false
  );
  
  CREATE TABLE "footer" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"signoff" varchar DEFAULT 'Bring the hard one.',
  	"invitation" varchar DEFAULT 'The first brainstorm is free. Send a few lines and we''ll find a time.',
  	"email_button_label" varchar DEFAULT 'Email the studio',
  	"brand_text" varchar DEFAULT 'Red Clover',
  	"brand_aria_label" varchar DEFAULT 'Red Clover Software, home',
  	"copyright_name" varchar DEFAULT 'Red Clover Software',
  	"closing_line" varchar DEFAULT 'Built in Nova Scotia.',
  	"bottom_link_page_id" integer,
  	"bottom_link_url" varchar,
  	"bottom_link_label" varchar,
  	"bottom_link_title" varchar,
  	"linkedin_label" varchar DEFAULT 'LinkedIn',
  	"instagram_label" varchar DEFAULT 'Instagram',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "site_settings_process" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_not_found_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"href" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_field_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer NOT NULL,
  	"caption" varchar NOT NULL,
  	"post_url" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"contact_email" varchar DEFAULT 'frontdesk@redcloversoftware.ca',
  	"location" varchar DEFAULT 'South Shore, Nova Scotia',
  	"instagram_url" varchar,
  	"linkedin_url" varchar,
  	"booking_status" varchar,
  	"service_process_eyebrow" varchar,
  	"service_process_heading" varchar,
  	"service_process_lede" varchar,
  	"not_found_eyebrow" varchar,
  	"not_found_heading" varchar,
  	"not_found_lede" varchar,
  	"article_aside_blog_eyebrow" varchar,
  	"article_aside_blog_body" varchar,
  	"article_aside_blog_email_label" varchar,
  	"article_aside_blog_index_label" varchar,
  	"article_aside_study_contact_label" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "contact_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT false,
  	"recipient_email" varchar,
  	"sender_email" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_hero_links" ADD CONSTRAINT "pages_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_studio_items" ADD CONSTRAINT "pages_modules_studio_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_work_items" ADD CONSTRAINT "pages_modules_work_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_work_aside_items" ADD CONSTRAINT "pages_modules_work_aside_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_accessibility_items" ADD CONSTRAINT "pages_modules_accessibility_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_services_items" ADD CONSTRAINT "pages_modules_services_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_fast_card_items" ADD CONSTRAINT "pages_modules_fast_card_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_process_items" ADD CONSTRAINT "pages_modules_process_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_notes_items" ADD CONSTRAINT "pages_modules_notes_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_agency_items" ADD CONSTRAINT "pages_modules_agency_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_products_items" ADD CONSTRAINT "pages_modules_products_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_stories_items" ADD CONSTRAINT "pages_modules_stories_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_contact_items" ADD CONSTRAINT "pages_modules_contact_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_location_items" ADD CONSTRAINT "pages_modules_location_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_brainstorm_items" ADD CONSTRAINT "pages_modules_brainstorm_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_fast_items" ADD CONSTRAINT "pages_modules_fast_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_essentials_items" ADD CONSTRAINT "pages_modules_essentials_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_closing_items" ADD CONSTRAINT "pages_modules_closing_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_details_items" ADD CONSTRAINT "pages_modules_details_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_method_items" ADD CONSTRAINT "pages_modules_method_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_empty_items" ADD CONSTRAINT "pages_modules_empty_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_ticker" ADD CONSTRAINT "pages_modules_ticker_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_modules_hero_links" ADD CONSTRAINT "pages_modules_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_portfolio_gallery_slides" ADD CONSTRAINT "pages_portfolio_gallery_slides_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_portfolio_gallery_slides" ADD CONSTRAINT "pages_portfolio_gallery_slides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_prose" ADD CONSTRAINT "pages_blocks_prose_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_features_items" ADD CONSTRAINT "pages_blocks_features_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_features" ADD CONSTRAINT "pages_blocks_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_steps_items" ADD CONSTRAINT "pages_blocks_steps_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_steps" ADD CONSTRAINT "pages_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_stats_items" ADD CONSTRAINT "pages_blocks_stats_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_stats" ADD CONSTRAINT "pages_blocks_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_faq_items" ADD CONSTRAINT "pages_blocks_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_faq"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_faq" ADD CONSTRAINT "pages_blocks_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_callout" ADD CONSTRAINT "pages_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery_gallery_slides" ADD CONSTRAINT "pages_blocks_gallery_gallery_slides_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery_gallery_slides" ADD CONSTRAINT "pages_blocks_gallery_gallery_slides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery" ADD CONSTRAINT "pages_blocks_gallery_gallery_sheet_id_media_id_fk" FOREIGN KEY ("gallery_sheet_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery" ADD CONSTRAINT "pages_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_service_cards_service_paths" ADD CONSTRAINT "pages_blocks_service_cards_service_paths_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_service_cards_items" ADD CONSTRAINT "pages_blocks_service_cards_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_service_cards" ADD CONSTRAINT "pages_blocks_service_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_products_products_technical_notes" ADD CONSTRAINT "pages_blocks_products_products_technical_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_products_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_products_products" ADD CONSTRAINT "pages_blocks_products_products_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_products_products" ADD CONSTRAINT "pages_blocks_products_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_products" ADD CONSTRAINT "pages_blocks_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_case_studies" ADD CONSTRAINT "pages_blocks_case_studies_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_posts" ADD CONSTRAINT "pages_blocks_posts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_studio_notes_notes" ADD CONSTRAINT "pages_blocks_studio_notes_notes_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_studio_notes_notes" ADD CONSTRAINT "pages_blocks_studio_notes_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_studio_notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_studio_notes" ADD CONSTRAINT "pages_blocks_studio_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact_form" ADD CONSTRAINT "pages_blocks_contact_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_ticker_items" ADD CONSTRAINT "pages_blocks_ticker_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_ticker"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_ticker" ADD CONSTRAINT "pages_blocks_ticker_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_showcase_technical_notes" ADD CONSTRAINT "pages_showcase_technical_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_showcase"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_showcase" ADD CONSTRAINT "pages_showcase_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_showcase" ADD CONSTRAINT "pages_showcase_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_lead_image_id_media_id_fk" FOREIGN KEY ("lead_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_portfolio_gallery_sheet_id_media_id_fk" FOREIGN KEY ("portfolio_gallery_sheet_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_share_image_id_media_id_fk" FOREIGN KEY ("share_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_version_hero_links" ADD CONSTRAINT "_pages_v_version_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_studio_items" ADD CONSTRAINT "_pages_v_version_modules_studio_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_work_items" ADD CONSTRAINT "_pages_v_version_modules_work_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_work_aside_items" ADD CONSTRAINT "_pages_v_version_modules_work_aside_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_accessibility_items" ADD CONSTRAINT "_pages_v_version_modules_accessibility_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_services_items" ADD CONSTRAINT "_pages_v_version_modules_services_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_fast_card_items" ADD CONSTRAINT "_pages_v_version_modules_fast_card_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_process_items" ADD CONSTRAINT "_pages_v_version_modules_process_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_notes_items" ADD CONSTRAINT "_pages_v_version_modules_notes_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_agency_items" ADD CONSTRAINT "_pages_v_version_modules_agency_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_products_items" ADD CONSTRAINT "_pages_v_version_modules_products_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_stories_items" ADD CONSTRAINT "_pages_v_version_modules_stories_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_contact_items" ADD CONSTRAINT "_pages_v_version_modules_contact_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_location_items" ADD CONSTRAINT "_pages_v_version_modules_location_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_brainstorm_items" ADD CONSTRAINT "_pages_v_version_modules_brainstorm_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_fast_items" ADD CONSTRAINT "_pages_v_version_modules_fast_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_essentials_items" ADD CONSTRAINT "_pages_v_version_modules_essentials_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_closing_items" ADD CONSTRAINT "_pages_v_version_modules_closing_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_details_items" ADD CONSTRAINT "_pages_v_version_modules_details_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_method_items" ADD CONSTRAINT "_pages_v_version_modules_method_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_empty_items" ADD CONSTRAINT "_pages_v_version_modules_empty_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_ticker" ADD CONSTRAINT "_pages_v_version_modules_ticker_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_modules_hero_links" ADD CONSTRAINT "_pages_v_version_modules_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_portfolio_gallery_slides" ADD CONSTRAINT "_pages_v_version_portfolio_gallery_slides_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_version_portfolio_gallery_slides" ADD CONSTRAINT "_pages_v_version_portfolio_gallery_slides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_prose" ADD CONSTRAINT "_pages_v_blocks_prose_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_features_items" ADD CONSTRAINT "_pages_v_blocks_features_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_features" ADD CONSTRAINT "_pages_v_blocks_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_steps_items" ADD CONSTRAINT "_pages_v_blocks_steps_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_steps" ADD CONSTRAINT "_pages_v_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_stats_items" ADD CONSTRAINT "_pages_v_blocks_stats_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_stats" ADD CONSTRAINT "_pages_v_blocks_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_faq_items" ADD CONSTRAINT "_pages_v_blocks_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_faq"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_faq" ADD CONSTRAINT "_pages_v_blocks_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_callout" ADD CONSTRAINT "_pages_v_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery_gallery_slides" ADD CONSTRAINT "_pages_v_blocks_gallery_gallery_slides_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery_gallery_slides" ADD CONSTRAINT "_pages_v_blocks_gallery_gallery_slides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery" ADD CONSTRAINT "_pages_v_blocks_gallery_gallery_sheet_id_media_id_fk" FOREIGN KEY ("gallery_sheet_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery" ADD CONSTRAINT "_pages_v_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_service_cards_service_paths" ADD CONSTRAINT "_pages_v_blocks_service_cards_service_paths_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_service_cards_items" ADD CONSTRAINT "_pages_v_blocks_service_cards_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_service_cards" ADD CONSTRAINT "_pages_v_blocks_service_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_products_products_technical_notes" ADD CONSTRAINT "_pages_v_blocks_products_products_technical_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_products_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_products_products" ADD CONSTRAINT "_pages_v_blocks_products_products_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_products_products" ADD CONSTRAINT "_pages_v_blocks_products_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_products" ADD CONSTRAINT "_pages_v_blocks_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_case_studies" ADD CONSTRAINT "_pages_v_blocks_case_studies_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_posts" ADD CONSTRAINT "_pages_v_blocks_posts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_studio_notes_notes" ADD CONSTRAINT "_pages_v_blocks_studio_notes_notes_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_studio_notes_notes" ADD CONSTRAINT "_pages_v_blocks_studio_notes_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_studio_notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_studio_notes" ADD CONSTRAINT "_pages_v_blocks_studio_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact_form" ADD CONSTRAINT "_pages_v_blocks_contact_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_ticker_items" ADD CONSTRAINT "_pages_v_blocks_ticker_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_ticker"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_ticker" ADD CONSTRAINT "_pages_v_blocks_ticker_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_showcase_technical_notes" ADD CONSTRAINT "_pages_v_version_showcase_technical_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_version_showcase"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_showcase" ADD CONSTRAINT "_pages_v_version_showcase_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_version_showcase" ADD CONSTRAINT "_pages_v_version_showcase_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_lead_image_id_media_id_fk" FOREIGN KEY ("version_lead_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_portfolio_gallery_sheet_id_media_id_fk" FOREIGN KEY ("version_portfolio_gallery_sheet_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_share_image_id_media_id_fk" FOREIGN KEY ("version_share_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_prose" ADD CONSTRAINT "case_studies_blocks_prose_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_features_items" ADD CONSTRAINT "case_studies_blocks_features_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_features" ADD CONSTRAINT "case_studies_blocks_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_steps_items" ADD CONSTRAINT "case_studies_blocks_steps_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_steps" ADD CONSTRAINT "case_studies_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_stats_items" ADD CONSTRAINT "case_studies_blocks_stats_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_stats" ADD CONSTRAINT "case_studies_blocks_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_faq_items" ADD CONSTRAINT "case_studies_blocks_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_faq"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_faq" ADD CONSTRAINT "case_studies_blocks_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_callout" ADD CONSTRAINT "case_studies_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_gallery_gallery_slides" ADD CONSTRAINT "case_studies_blocks_gallery_gallery_slides_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_gallery_gallery_slides" ADD CONSTRAINT "case_studies_blocks_gallery_gallery_slides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_gallery" ADD CONSTRAINT "case_studies_blocks_gallery_gallery_sheet_id_media_id_fk" FOREIGN KEY ("gallery_sheet_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_gallery" ADD CONSTRAINT "case_studies_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_service_cards_service_paths" ADD CONSTRAINT "case_studies_blocks_service_cards_service_paths_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_service_cards_items" ADD CONSTRAINT "case_studies_blocks_service_cards_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_service_cards" ADD CONSTRAINT "case_studies_blocks_service_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_products_products_technical_notes" ADD CONSTRAINT "case_studies_blocks_products_products_technical_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_products_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_products_products" ADD CONSTRAINT "case_studies_blocks_products_products_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_products_products" ADD CONSTRAINT "case_studies_blocks_products_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_products" ADD CONSTRAINT "case_studies_blocks_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_case_studies" ADD CONSTRAINT "case_studies_blocks_case_studies_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_posts" ADD CONSTRAINT "case_studies_blocks_posts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_studio_notes_notes" ADD CONSTRAINT "case_studies_blocks_studio_notes_notes_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_studio_notes_notes" ADD CONSTRAINT "case_studies_blocks_studio_notes_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_studio_notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_studio_notes" ADD CONSTRAINT "case_studies_blocks_studio_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_contact_form" ADD CONSTRAINT "case_studies_blocks_contact_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_ticker_items" ADD CONSTRAINT "case_studies_blocks_ticker_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies_blocks_ticker"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies_blocks_ticker" ADD CONSTRAINT "case_studies_blocks_ticker_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "case_studies" ADD CONSTRAINT "case_studies_client_logo_id_media_id_fk" FOREIGN KEY ("client_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "case_studies" ADD CONSTRAINT "case_studies_lead_image_id_media_id_fk" FOREIGN KEY ("lead_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "case_studies" ADD CONSTRAINT "case_studies_share_image_id_media_id_fk" FOREIGN KEY ("share_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_blocks_prose" ADD CONSTRAINT "posts_blocks_prose_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_features_items" ADD CONSTRAINT "posts_blocks_features_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_features" ADD CONSTRAINT "posts_blocks_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_steps_items" ADD CONSTRAINT "posts_blocks_steps_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_steps" ADD CONSTRAINT "posts_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_stats_items" ADD CONSTRAINT "posts_blocks_stats_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_stats" ADD CONSTRAINT "posts_blocks_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_faq_items" ADD CONSTRAINT "posts_blocks_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_faq"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_faq" ADD CONSTRAINT "posts_blocks_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_callout" ADD CONSTRAINT "posts_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_gallery_gallery_slides" ADD CONSTRAINT "posts_blocks_gallery_gallery_slides_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_blocks_gallery_gallery_slides" ADD CONSTRAINT "posts_blocks_gallery_gallery_slides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_gallery" ADD CONSTRAINT "posts_blocks_gallery_gallery_sheet_id_media_id_fk" FOREIGN KEY ("gallery_sheet_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_blocks_gallery" ADD CONSTRAINT "posts_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_service_cards_service_paths" ADD CONSTRAINT "posts_blocks_service_cards_service_paths_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_service_cards_items" ADD CONSTRAINT "posts_blocks_service_cards_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_service_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_service_cards" ADD CONSTRAINT "posts_blocks_service_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_products_products_technical_notes" ADD CONSTRAINT "posts_blocks_products_products_technical_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_products_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_products_products" ADD CONSTRAINT "posts_blocks_products_products_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_blocks_products_products" ADD CONSTRAINT "posts_blocks_products_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_products" ADD CONSTRAINT "posts_blocks_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_case_studies" ADD CONSTRAINT "posts_blocks_case_studies_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_posts" ADD CONSTRAINT "posts_blocks_posts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_studio_notes_notes" ADD CONSTRAINT "posts_blocks_studio_notes_notes_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_blocks_studio_notes_notes" ADD CONSTRAINT "posts_blocks_studio_notes_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_studio_notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_studio_notes" ADD CONSTRAINT "posts_blocks_studio_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_contact_form" ADD CONSTRAINT "posts_blocks_contact_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_ticker_items" ADD CONSTRAINT "posts_blocks_ticker_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_blocks_ticker"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_blocks_ticker" ADD CONSTRAINT "posts_blocks_ticker_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_share_image_id_media_id_fk" FOREIGN KEY ("share_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_case_studies_fk" FOREIGN KEY ("case_studies_id") REFERENCES "public"."case_studies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contact_rate_limits_fk" FOREIGN KEY ("contact_rate_limits_id") REFERENCES "public"."contact_rate_limits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_content_imports_fk" FOREIGN KEY ("content_imports_id") REFERENCES "public"."content_imports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_navigation" ADD CONSTRAINT "header_navigation_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_navigation" ADD CONSTRAINT "header_navigation_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header" ADD CONSTRAINT "header_fast_lane_link_page_id_pages_id_fk" FOREIGN KEY ("fast_lane_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header" ADD CONSTRAINT "header_contact_link_page_id_pages_id_fk" FOREIGN KEY ("contact_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "footer_columns_links" ADD CONSTRAINT "footer_columns_links_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "footer_columns_links" ADD CONSTRAINT "footer_columns_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_columns" ADD CONSTRAINT "footer_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer" ADD CONSTRAINT "footer_bottom_link_page_id_pages_id_fk" FOREIGN KEY ("bottom_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings_process" ADD CONSTRAINT "site_settings_process_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_not_found_items" ADD CONSTRAINT "site_settings_not_found_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_field_notes" ADD CONSTRAINT "site_settings_field_notes_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings_field_notes" ADD CONSTRAINT "site_settings_field_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "pages_hero_links_order_idx" ON "pages_hero_links" USING btree ("_order");
  CREATE INDEX "pages_hero_links_parent_id_idx" ON "pages_hero_links" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_studio_items_order_idx" ON "pages_modules_studio_items" USING btree ("_order");
  CREATE INDEX "pages_modules_studio_items_parent_id_idx" ON "pages_modules_studio_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_work_items_order_idx" ON "pages_modules_work_items" USING btree ("_order");
  CREATE INDEX "pages_modules_work_items_parent_id_idx" ON "pages_modules_work_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_work_aside_items_order_idx" ON "pages_modules_work_aside_items" USING btree ("_order");
  CREATE INDEX "pages_modules_work_aside_items_parent_id_idx" ON "pages_modules_work_aside_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_accessibility_items_order_idx" ON "pages_modules_accessibility_items" USING btree ("_order");
  CREATE INDEX "pages_modules_accessibility_items_parent_id_idx" ON "pages_modules_accessibility_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_services_items_order_idx" ON "pages_modules_services_items" USING btree ("_order");
  CREATE INDEX "pages_modules_services_items_parent_id_idx" ON "pages_modules_services_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_fast_card_items_order_idx" ON "pages_modules_fast_card_items" USING btree ("_order");
  CREATE INDEX "pages_modules_fast_card_items_parent_id_idx" ON "pages_modules_fast_card_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_process_items_order_idx" ON "pages_modules_process_items" USING btree ("_order");
  CREATE INDEX "pages_modules_process_items_parent_id_idx" ON "pages_modules_process_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_notes_items_order_idx" ON "pages_modules_notes_items" USING btree ("_order");
  CREATE INDEX "pages_modules_notes_items_parent_id_idx" ON "pages_modules_notes_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_agency_items_order_idx" ON "pages_modules_agency_items" USING btree ("_order");
  CREATE INDEX "pages_modules_agency_items_parent_id_idx" ON "pages_modules_agency_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_products_items_order_idx" ON "pages_modules_products_items" USING btree ("_order");
  CREATE INDEX "pages_modules_products_items_parent_id_idx" ON "pages_modules_products_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_stories_items_order_idx" ON "pages_modules_stories_items" USING btree ("_order");
  CREATE INDEX "pages_modules_stories_items_parent_id_idx" ON "pages_modules_stories_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_contact_items_order_idx" ON "pages_modules_contact_items" USING btree ("_order");
  CREATE INDEX "pages_modules_contact_items_parent_id_idx" ON "pages_modules_contact_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_location_items_order_idx" ON "pages_modules_location_items" USING btree ("_order");
  CREATE INDEX "pages_modules_location_items_parent_id_idx" ON "pages_modules_location_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_brainstorm_items_order_idx" ON "pages_modules_brainstorm_items" USING btree ("_order");
  CREATE INDEX "pages_modules_brainstorm_items_parent_id_idx" ON "pages_modules_brainstorm_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_fast_items_order_idx" ON "pages_modules_fast_items" USING btree ("_order");
  CREATE INDEX "pages_modules_fast_items_parent_id_idx" ON "pages_modules_fast_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_essentials_items_order_idx" ON "pages_modules_essentials_items" USING btree ("_order");
  CREATE INDEX "pages_modules_essentials_items_parent_id_idx" ON "pages_modules_essentials_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_closing_items_order_idx" ON "pages_modules_closing_items" USING btree ("_order");
  CREATE INDEX "pages_modules_closing_items_parent_id_idx" ON "pages_modules_closing_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_details_items_order_idx" ON "pages_modules_details_items" USING btree ("_order");
  CREATE INDEX "pages_modules_details_items_parent_id_idx" ON "pages_modules_details_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_method_items_order_idx" ON "pages_modules_method_items" USING btree ("_order");
  CREATE INDEX "pages_modules_method_items_parent_id_idx" ON "pages_modules_method_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_empty_items_order_idx" ON "pages_modules_empty_items" USING btree ("_order");
  CREATE INDEX "pages_modules_empty_items_parent_id_idx" ON "pages_modules_empty_items" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_ticker_order_idx" ON "pages_modules_ticker" USING btree ("_order");
  CREATE INDEX "pages_modules_ticker_parent_id_idx" ON "pages_modules_ticker" USING btree ("_parent_id");
  CREATE INDEX "pages_modules_hero_links_order_idx" ON "pages_modules_hero_links" USING btree ("_order");
  CREATE INDEX "pages_modules_hero_links_parent_id_idx" ON "pages_modules_hero_links" USING btree ("_parent_id");
  CREATE INDEX "pages_portfolio_gallery_slides_order_idx" ON "pages_portfolio_gallery_slides" USING btree ("_order");
  CREATE INDEX "pages_portfolio_gallery_slides_parent_id_idx" ON "pages_portfolio_gallery_slides" USING btree ("_parent_id");
  CREATE INDEX "pages_portfolio_gallery_slides_image_idx" ON "pages_portfolio_gallery_slides" USING btree ("image_id");
  CREATE INDEX "pages_blocks_prose_order_idx" ON "pages_blocks_prose" USING btree ("_order");
  CREATE INDEX "pages_blocks_prose_parent_id_idx" ON "pages_blocks_prose" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_prose_path_idx" ON "pages_blocks_prose" USING btree ("_path");
  CREATE INDEX "pages_blocks_features_items_order_idx" ON "pages_blocks_features_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_features_items_parent_id_idx" ON "pages_blocks_features_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_features_order_idx" ON "pages_blocks_features" USING btree ("_order");
  CREATE INDEX "pages_blocks_features_parent_id_idx" ON "pages_blocks_features" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_features_path_idx" ON "pages_blocks_features" USING btree ("_path");
  CREATE INDEX "pages_blocks_steps_items_order_idx" ON "pages_blocks_steps_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_steps_items_parent_id_idx" ON "pages_blocks_steps_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_steps_order_idx" ON "pages_blocks_steps" USING btree ("_order");
  CREATE INDEX "pages_blocks_steps_parent_id_idx" ON "pages_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_steps_path_idx" ON "pages_blocks_steps" USING btree ("_path");
  CREATE INDEX "pages_blocks_stats_items_order_idx" ON "pages_blocks_stats_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_stats_items_parent_id_idx" ON "pages_blocks_stats_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_stats_order_idx" ON "pages_blocks_stats" USING btree ("_order");
  CREATE INDEX "pages_blocks_stats_parent_id_idx" ON "pages_blocks_stats" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_stats_path_idx" ON "pages_blocks_stats" USING btree ("_path");
  CREATE INDEX "pages_blocks_faq_items_order_idx" ON "pages_blocks_faq_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_faq_items_parent_id_idx" ON "pages_blocks_faq_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_faq_order_idx" ON "pages_blocks_faq" USING btree ("_order");
  CREATE INDEX "pages_blocks_faq_parent_id_idx" ON "pages_blocks_faq" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_faq_path_idx" ON "pages_blocks_faq" USING btree ("_path");
  CREATE INDEX "pages_blocks_callout_order_idx" ON "pages_blocks_callout" USING btree ("_order");
  CREATE INDEX "pages_blocks_callout_parent_id_idx" ON "pages_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_callout_path_idx" ON "pages_blocks_callout" USING btree ("_path");
  CREATE INDEX "pages_blocks_gallery_gallery_slides_order_idx" ON "pages_blocks_gallery_gallery_slides" USING btree ("_order");
  CREATE INDEX "pages_blocks_gallery_gallery_slides_parent_id_idx" ON "pages_blocks_gallery_gallery_slides" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_gallery_gallery_slides_image_idx" ON "pages_blocks_gallery_gallery_slides" USING btree ("image_id");
  CREATE INDEX "pages_blocks_gallery_order_idx" ON "pages_blocks_gallery" USING btree ("_order");
  CREATE INDEX "pages_blocks_gallery_parent_id_idx" ON "pages_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_gallery_path_idx" ON "pages_blocks_gallery" USING btree ("_path");
  CREATE INDEX "pages_blocks_gallery_gallery_gallery_sheet_idx" ON "pages_blocks_gallery" USING btree ("gallery_sheet_id");
  CREATE INDEX "pages_blocks_service_cards_service_paths_order_idx" ON "pages_blocks_service_cards_service_paths" USING btree ("_order");
  CREATE INDEX "pages_blocks_service_cards_service_paths_parent_id_idx" ON "pages_blocks_service_cards_service_paths" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_service_cards_items_order_idx" ON "pages_blocks_service_cards_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_service_cards_items_parent_id_idx" ON "pages_blocks_service_cards_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_service_cards_order_idx" ON "pages_blocks_service_cards" USING btree ("_order");
  CREATE INDEX "pages_blocks_service_cards_parent_id_idx" ON "pages_blocks_service_cards" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_service_cards_path_idx" ON "pages_blocks_service_cards" USING btree ("_path");
  CREATE INDEX "pages_blocks_products_products_technical_notes_order_idx" ON "pages_blocks_products_products_technical_notes" USING btree ("_order");
  CREATE INDEX "pages_blocks_products_products_technical_notes_parent_id_idx" ON "pages_blocks_products_products_technical_notes" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_products_products_order_idx" ON "pages_blocks_products_products" USING btree ("_order");
  CREATE INDEX "pages_blocks_products_products_parent_id_idx" ON "pages_blocks_products_products" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_products_products_image_idx" ON "pages_blocks_products_products" USING btree ("image_id");
  CREATE INDEX "pages_blocks_products_order_idx" ON "pages_blocks_products" USING btree ("_order");
  CREATE INDEX "pages_blocks_products_parent_id_idx" ON "pages_blocks_products" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_products_path_idx" ON "pages_blocks_products" USING btree ("_path");
  CREATE INDEX "pages_blocks_case_studies_order_idx" ON "pages_blocks_case_studies" USING btree ("_order");
  CREATE INDEX "pages_blocks_case_studies_parent_id_idx" ON "pages_blocks_case_studies" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_case_studies_path_idx" ON "pages_blocks_case_studies" USING btree ("_path");
  CREATE INDEX "pages_blocks_posts_order_idx" ON "pages_blocks_posts" USING btree ("_order");
  CREATE INDEX "pages_blocks_posts_parent_id_idx" ON "pages_blocks_posts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_posts_path_idx" ON "pages_blocks_posts" USING btree ("_path");
  CREATE INDEX "pages_blocks_studio_notes_notes_order_idx" ON "pages_blocks_studio_notes_notes" USING btree ("_order");
  CREATE INDEX "pages_blocks_studio_notes_notes_parent_id_idx" ON "pages_blocks_studio_notes_notes" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_studio_notes_notes_photo_idx" ON "pages_blocks_studio_notes_notes" USING btree ("photo_id");
  CREATE INDEX "pages_blocks_studio_notes_order_idx" ON "pages_blocks_studio_notes" USING btree ("_order");
  CREATE INDEX "pages_blocks_studio_notes_parent_id_idx" ON "pages_blocks_studio_notes" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_studio_notes_path_idx" ON "pages_blocks_studio_notes" USING btree ("_path");
  CREATE INDEX "pages_blocks_contact_form_order_idx" ON "pages_blocks_contact_form" USING btree ("_order");
  CREATE INDEX "pages_blocks_contact_form_parent_id_idx" ON "pages_blocks_contact_form" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_contact_form_path_idx" ON "pages_blocks_contact_form" USING btree ("_path");
  CREATE INDEX "pages_blocks_ticker_items_order_idx" ON "pages_blocks_ticker_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_ticker_items_parent_id_idx" ON "pages_blocks_ticker_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_ticker_order_idx" ON "pages_blocks_ticker" USING btree ("_order");
  CREATE INDEX "pages_blocks_ticker_parent_id_idx" ON "pages_blocks_ticker" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_ticker_path_idx" ON "pages_blocks_ticker" USING btree ("_path");
  CREATE INDEX "pages_showcase_technical_notes_order_idx" ON "pages_showcase_technical_notes" USING btree ("_order");
  CREATE INDEX "pages_showcase_technical_notes_parent_id_idx" ON "pages_showcase_technical_notes" USING btree ("_parent_id");
  CREATE INDEX "pages_showcase_order_idx" ON "pages_showcase" USING btree ("_order");
  CREATE INDEX "pages_showcase_parent_id_idx" ON "pages_showcase" USING btree ("_parent_id");
  CREATE INDEX "pages_showcase_image_idx" ON "pages_showcase" USING btree ("image_id");
  CREATE UNIQUE INDEX "pages_pathname_idx" ON "pages" USING btree ("pathname");
  CREATE INDEX "pages_lead_image_idx" ON "pages" USING btree ("lead_image_id");
  CREATE INDEX "pages_portfolio_gallery_portfolio_gallery_sheet_idx" ON "pages" USING btree ("portfolio_gallery_sheet_id");
  CREATE INDEX "pages_share_image_idx" ON "pages" USING btree ("share_image_id");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE INDEX "_pages_v_version_hero_links_order_idx" ON "_pages_v_version_hero_links" USING btree ("_order");
  CREATE INDEX "_pages_v_version_hero_links_parent_id_idx" ON "_pages_v_version_hero_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_studio_items_order_idx" ON "_pages_v_version_modules_studio_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_studio_items_parent_id_idx" ON "_pages_v_version_modules_studio_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_work_items_order_idx" ON "_pages_v_version_modules_work_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_work_items_parent_id_idx" ON "_pages_v_version_modules_work_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_work_aside_items_order_idx" ON "_pages_v_version_modules_work_aside_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_work_aside_items_parent_id_idx" ON "_pages_v_version_modules_work_aside_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_accessibility_items_order_idx" ON "_pages_v_version_modules_accessibility_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_accessibility_items_parent_id_idx" ON "_pages_v_version_modules_accessibility_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_services_items_order_idx" ON "_pages_v_version_modules_services_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_services_items_parent_id_idx" ON "_pages_v_version_modules_services_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_fast_card_items_order_idx" ON "_pages_v_version_modules_fast_card_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_fast_card_items_parent_id_idx" ON "_pages_v_version_modules_fast_card_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_process_items_order_idx" ON "_pages_v_version_modules_process_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_process_items_parent_id_idx" ON "_pages_v_version_modules_process_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_notes_items_order_idx" ON "_pages_v_version_modules_notes_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_notes_items_parent_id_idx" ON "_pages_v_version_modules_notes_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_agency_items_order_idx" ON "_pages_v_version_modules_agency_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_agency_items_parent_id_idx" ON "_pages_v_version_modules_agency_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_products_items_order_idx" ON "_pages_v_version_modules_products_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_products_items_parent_id_idx" ON "_pages_v_version_modules_products_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_stories_items_order_idx" ON "_pages_v_version_modules_stories_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_stories_items_parent_id_idx" ON "_pages_v_version_modules_stories_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_contact_items_order_idx" ON "_pages_v_version_modules_contact_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_contact_items_parent_id_idx" ON "_pages_v_version_modules_contact_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_location_items_order_idx" ON "_pages_v_version_modules_location_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_location_items_parent_id_idx" ON "_pages_v_version_modules_location_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_brainstorm_items_order_idx" ON "_pages_v_version_modules_brainstorm_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_brainstorm_items_parent_id_idx" ON "_pages_v_version_modules_brainstorm_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_fast_items_order_idx" ON "_pages_v_version_modules_fast_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_fast_items_parent_id_idx" ON "_pages_v_version_modules_fast_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_essentials_items_order_idx" ON "_pages_v_version_modules_essentials_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_essentials_items_parent_id_idx" ON "_pages_v_version_modules_essentials_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_closing_items_order_idx" ON "_pages_v_version_modules_closing_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_closing_items_parent_id_idx" ON "_pages_v_version_modules_closing_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_details_items_order_idx" ON "_pages_v_version_modules_details_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_details_items_parent_id_idx" ON "_pages_v_version_modules_details_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_method_items_order_idx" ON "_pages_v_version_modules_method_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_method_items_parent_id_idx" ON "_pages_v_version_modules_method_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_empty_items_order_idx" ON "_pages_v_version_modules_empty_items" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_empty_items_parent_id_idx" ON "_pages_v_version_modules_empty_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_ticker_order_idx" ON "_pages_v_version_modules_ticker" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_ticker_parent_id_idx" ON "_pages_v_version_modules_ticker" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_modules_hero_links_order_idx" ON "_pages_v_version_modules_hero_links" USING btree ("_order");
  CREATE INDEX "_pages_v_version_modules_hero_links_parent_id_idx" ON "_pages_v_version_modules_hero_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_portfolio_gallery_slides_order_idx" ON "_pages_v_version_portfolio_gallery_slides" USING btree ("_order");
  CREATE INDEX "_pages_v_version_portfolio_gallery_slides_parent_id_idx" ON "_pages_v_version_portfolio_gallery_slides" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_portfolio_gallery_slides_image_idx" ON "_pages_v_version_portfolio_gallery_slides" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_prose_order_idx" ON "_pages_v_blocks_prose" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_prose_parent_id_idx" ON "_pages_v_blocks_prose" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_prose_path_idx" ON "_pages_v_blocks_prose" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_features_items_order_idx" ON "_pages_v_blocks_features_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_features_items_parent_id_idx" ON "_pages_v_blocks_features_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_features_order_idx" ON "_pages_v_blocks_features" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_features_parent_id_idx" ON "_pages_v_blocks_features" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_features_path_idx" ON "_pages_v_blocks_features" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_steps_items_order_idx" ON "_pages_v_blocks_steps_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_steps_items_parent_id_idx" ON "_pages_v_blocks_steps_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_steps_order_idx" ON "_pages_v_blocks_steps" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_steps_parent_id_idx" ON "_pages_v_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_steps_path_idx" ON "_pages_v_blocks_steps" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_stats_items_order_idx" ON "_pages_v_blocks_stats_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_stats_items_parent_id_idx" ON "_pages_v_blocks_stats_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_stats_order_idx" ON "_pages_v_blocks_stats" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_stats_parent_id_idx" ON "_pages_v_blocks_stats" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_stats_path_idx" ON "_pages_v_blocks_stats" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_faq_items_order_idx" ON "_pages_v_blocks_faq_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_faq_items_parent_id_idx" ON "_pages_v_blocks_faq_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_faq_order_idx" ON "_pages_v_blocks_faq" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_faq_parent_id_idx" ON "_pages_v_blocks_faq" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_faq_path_idx" ON "_pages_v_blocks_faq" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_callout_order_idx" ON "_pages_v_blocks_callout" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_callout_parent_id_idx" ON "_pages_v_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_callout_path_idx" ON "_pages_v_blocks_callout" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_gallery_gallery_slides_order_idx" ON "_pages_v_blocks_gallery_gallery_slides" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_gallery_gallery_slides_parent_id_idx" ON "_pages_v_blocks_gallery_gallery_slides" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_gallery_gallery_slides_image_idx" ON "_pages_v_blocks_gallery_gallery_slides" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_gallery_order_idx" ON "_pages_v_blocks_gallery" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_gallery_parent_id_idx" ON "_pages_v_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_gallery_path_idx" ON "_pages_v_blocks_gallery" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_gallery_gallery_gallery_sheet_idx" ON "_pages_v_blocks_gallery" USING btree ("gallery_sheet_id");
  CREATE INDEX "_pages_v_blocks_service_cards_service_paths_order_idx" ON "_pages_v_blocks_service_cards_service_paths" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_service_cards_service_paths_parent_id_idx" ON "_pages_v_blocks_service_cards_service_paths" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_service_cards_items_order_idx" ON "_pages_v_blocks_service_cards_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_service_cards_items_parent_id_idx" ON "_pages_v_blocks_service_cards_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_service_cards_order_idx" ON "_pages_v_blocks_service_cards" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_service_cards_parent_id_idx" ON "_pages_v_blocks_service_cards" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_service_cards_path_idx" ON "_pages_v_blocks_service_cards" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_products_products_technical_notes_order_idx" ON "_pages_v_blocks_products_products_technical_notes" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_products_products_technical_notes_parent_id_idx" ON "_pages_v_blocks_products_products_technical_notes" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_products_products_order_idx" ON "_pages_v_blocks_products_products" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_products_products_parent_id_idx" ON "_pages_v_blocks_products_products" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_products_products_image_idx" ON "_pages_v_blocks_products_products" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_products_order_idx" ON "_pages_v_blocks_products" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_products_parent_id_idx" ON "_pages_v_blocks_products" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_products_path_idx" ON "_pages_v_blocks_products" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_case_studies_order_idx" ON "_pages_v_blocks_case_studies" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_case_studies_parent_id_idx" ON "_pages_v_blocks_case_studies" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_case_studies_path_idx" ON "_pages_v_blocks_case_studies" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_posts_order_idx" ON "_pages_v_blocks_posts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_posts_parent_id_idx" ON "_pages_v_blocks_posts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_posts_path_idx" ON "_pages_v_blocks_posts" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_studio_notes_notes_order_idx" ON "_pages_v_blocks_studio_notes_notes" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_studio_notes_notes_parent_id_idx" ON "_pages_v_blocks_studio_notes_notes" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_studio_notes_notes_photo_idx" ON "_pages_v_blocks_studio_notes_notes" USING btree ("photo_id");
  CREATE INDEX "_pages_v_blocks_studio_notes_order_idx" ON "_pages_v_blocks_studio_notes" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_studio_notes_parent_id_idx" ON "_pages_v_blocks_studio_notes" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_studio_notes_path_idx" ON "_pages_v_blocks_studio_notes" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_contact_form_order_idx" ON "_pages_v_blocks_contact_form" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_contact_form_parent_id_idx" ON "_pages_v_blocks_contact_form" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_contact_form_path_idx" ON "_pages_v_blocks_contact_form" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_ticker_items_order_idx" ON "_pages_v_blocks_ticker_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_ticker_items_parent_id_idx" ON "_pages_v_blocks_ticker_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_ticker_order_idx" ON "_pages_v_blocks_ticker" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_ticker_parent_id_idx" ON "_pages_v_blocks_ticker" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_ticker_path_idx" ON "_pages_v_blocks_ticker" USING btree ("_path");
  CREATE INDEX "_pages_v_version_showcase_technical_notes_order_idx" ON "_pages_v_version_showcase_technical_notes" USING btree ("_order");
  CREATE INDEX "_pages_v_version_showcase_technical_notes_parent_id_idx" ON "_pages_v_version_showcase_technical_notes" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_showcase_order_idx" ON "_pages_v_version_showcase" USING btree ("_order");
  CREATE INDEX "_pages_v_version_showcase_parent_id_idx" ON "_pages_v_version_showcase" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_showcase_image_idx" ON "_pages_v_version_showcase" USING btree ("image_id");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_pathname_idx" ON "_pages_v" USING btree ("version_pathname");
  CREATE INDEX "_pages_v_version_version_lead_image_idx" ON "_pages_v" USING btree ("version_lead_image_id");
  CREATE INDEX "_pages_v_version_portfolio_gallery_version_portfolio_gal_idx" ON "_pages_v" USING btree ("version_portfolio_gallery_sheet_id");
  CREATE INDEX "_pages_v_version_version_share_image_idx" ON "_pages_v" USING btree ("version_share_image_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "case_studies_blocks_prose_order_idx" ON "case_studies_blocks_prose" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_prose_parent_id_idx" ON "case_studies_blocks_prose" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_prose_path_idx" ON "case_studies_blocks_prose" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_features_items_order_idx" ON "case_studies_blocks_features_items" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_features_items_parent_id_idx" ON "case_studies_blocks_features_items" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_features_order_idx" ON "case_studies_blocks_features" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_features_parent_id_idx" ON "case_studies_blocks_features" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_features_path_idx" ON "case_studies_blocks_features" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_steps_items_order_idx" ON "case_studies_blocks_steps_items" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_steps_items_parent_id_idx" ON "case_studies_blocks_steps_items" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_steps_order_idx" ON "case_studies_blocks_steps" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_steps_parent_id_idx" ON "case_studies_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_steps_path_idx" ON "case_studies_blocks_steps" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_stats_items_order_idx" ON "case_studies_blocks_stats_items" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_stats_items_parent_id_idx" ON "case_studies_blocks_stats_items" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_stats_order_idx" ON "case_studies_blocks_stats" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_stats_parent_id_idx" ON "case_studies_blocks_stats" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_stats_path_idx" ON "case_studies_blocks_stats" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_faq_items_order_idx" ON "case_studies_blocks_faq_items" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_faq_items_parent_id_idx" ON "case_studies_blocks_faq_items" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_faq_order_idx" ON "case_studies_blocks_faq" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_faq_parent_id_idx" ON "case_studies_blocks_faq" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_faq_path_idx" ON "case_studies_blocks_faq" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_callout_order_idx" ON "case_studies_blocks_callout" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_callout_parent_id_idx" ON "case_studies_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_callout_path_idx" ON "case_studies_blocks_callout" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_gallery_gallery_slides_order_idx" ON "case_studies_blocks_gallery_gallery_slides" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_gallery_gallery_slides_parent_id_idx" ON "case_studies_blocks_gallery_gallery_slides" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_gallery_gallery_slides_image_idx" ON "case_studies_blocks_gallery_gallery_slides" USING btree ("image_id");
  CREATE INDEX "case_studies_blocks_gallery_order_idx" ON "case_studies_blocks_gallery" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_gallery_parent_id_idx" ON "case_studies_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_gallery_path_idx" ON "case_studies_blocks_gallery" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_gallery_gallery_gallery_sheet_idx" ON "case_studies_blocks_gallery" USING btree ("gallery_sheet_id");
  CREATE INDEX "case_studies_blocks_service_cards_service_paths_order_idx" ON "case_studies_blocks_service_cards_service_paths" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_service_cards_service_paths_parent_id_idx" ON "case_studies_blocks_service_cards_service_paths" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_service_cards_items_order_idx" ON "case_studies_blocks_service_cards_items" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_service_cards_items_parent_id_idx" ON "case_studies_blocks_service_cards_items" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_service_cards_order_idx" ON "case_studies_blocks_service_cards" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_service_cards_parent_id_idx" ON "case_studies_blocks_service_cards" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_service_cards_path_idx" ON "case_studies_blocks_service_cards" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_products_products_technical_notes_order_idx" ON "case_studies_blocks_products_products_technical_notes" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_products_products_technical_notes_parent_id_idx" ON "case_studies_blocks_products_products_technical_notes" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_products_products_order_idx" ON "case_studies_blocks_products_products" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_products_products_parent_id_idx" ON "case_studies_blocks_products_products" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_products_products_image_idx" ON "case_studies_blocks_products_products" USING btree ("image_id");
  CREATE INDEX "case_studies_blocks_products_order_idx" ON "case_studies_blocks_products" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_products_parent_id_idx" ON "case_studies_blocks_products" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_products_path_idx" ON "case_studies_blocks_products" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_case_studies_order_idx" ON "case_studies_blocks_case_studies" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_case_studies_parent_id_idx" ON "case_studies_blocks_case_studies" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_case_studies_path_idx" ON "case_studies_blocks_case_studies" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_posts_order_idx" ON "case_studies_blocks_posts" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_posts_parent_id_idx" ON "case_studies_blocks_posts" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_posts_path_idx" ON "case_studies_blocks_posts" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_studio_notes_notes_order_idx" ON "case_studies_blocks_studio_notes_notes" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_studio_notes_notes_parent_id_idx" ON "case_studies_blocks_studio_notes_notes" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_studio_notes_notes_photo_idx" ON "case_studies_blocks_studio_notes_notes" USING btree ("photo_id");
  CREATE INDEX "case_studies_blocks_studio_notes_order_idx" ON "case_studies_blocks_studio_notes" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_studio_notes_parent_id_idx" ON "case_studies_blocks_studio_notes" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_studio_notes_path_idx" ON "case_studies_blocks_studio_notes" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_contact_form_order_idx" ON "case_studies_blocks_contact_form" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_contact_form_parent_id_idx" ON "case_studies_blocks_contact_form" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_contact_form_path_idx" ON "case_studies_blocks_contact_form" USING btree ("_path");
  CREATE INDEX "case_studies_blocks_ticker_items_order_idx" ON "case_studies_blocks_ticker_items" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_ticker_items_parent_id_idx" ON "case_studies_blocks_ticker_items" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_ticker_order_idx" ON "case_studies_blocks_ticker" USING btree ("_order");
  CREATE INDEX "case_studies_blocks_ticker_parent_id_idx" ON "case_studies_blocks_ticker" USING btree ("_parent_id");
  CREATE INDEX "case_studies_blocks_ticker_path_idx" ON "case_studies_blocks_ticker" USING btree ("_path");
  CREATE UNIQUE INDEX "case_studies_slug_idx" ON "case_studies" USING btree ("slug");
  CREATE UNIQUE INDEX "case_studies_legacy_post_id_idx" ON "case_studies" USING btree ("legacy_post_id");
  CREATE UNIQUE INDEX "case_studies_legacy_post_slug_idx" ON "case_studies" USING btree ("legacy_post_slug");
  CREATE INDEX "case_studies_client_logo_idx" ON "case_studies" USING btree ("client_logo_id");
  CREATE INDEX "case_studies_lead_image_idx" ON "case_studies" USING btree ("lead_image_id");
  CREATE INDEX "case_studies_share_image_idx" ON "case_studies" USING btree ("share_image_id");
  CREATE INDEX "case_studies_updated_at_idx" ON "case_studies" USING btree ("updated_at");
  CREATE INDEX "case_studies_created_at_idx" ON "case_studies" USING btree ("created_at");
  CREATE INDEX "posts_blocks_prose_order_idx" ON "posts_blocks_prose" USING btree ("_order");
  CREATE INDEX "posts_blocks_prose_parent_id_idx" ON "posts_blocks_prose" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_prose_path_idx" ON "posts_blocks_prose" USING btree ("_path");
  CREATE INDEX "posts_blocks_features_items_order_idx" ON "posts_blocks_features_items" USING btree ("_order");
  CREATE INDEX "posts_blocks_features_items_parent_id_idx" ON "posts_blocks_features_items" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_features_order_idx" ON "posts_blocks_features" USING btree ("_order");
  CREATE INDEX "posts_blocks_features_parent_id_idx" ON "posts_blocks_features" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_features_path_idx" ON "posts_blocks_features" USING btree ("_path");
  CREATE INDEX "posts_blocks_steps_items_order_idx" ON "posts_blocks_steps_items" USING btree ("_order");
  CREATE INDEX "posts_blocks_steps_items_parent_id_idx" ON "posts_blocks_steps_items" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_steps_order_idx" ON "posts_blocks_steps" USING btree ("_order");
  CREATE INDEX "posts_blocks_steps_parent_id_idx" ON "posts_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_steps_path_idx" ON "posts_blocks_steps" USING btree ("_path");
  CREATE INDEX "posts_blocks_stats_items_order_idx" ON "posts_blocks_stats_items" USING btree ("_order");
  CREATE INDEX "posts_blocks_stats_items_parent_id_idx" ON "posts_blocks_stats_items" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_stats_order_idx" ON "posts_blocks_stats" USING btree ("_order");
  CREATE INDEX "posts_blocks_stats_parent_id_idx" ON "posts_blocks_stats" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_stats_path_idx" ON "posts_blocks_stats" USING btree ("_path");
  CREATE INDEX "posts_blocks_faq_items_order_idx" ON "posts_blocks_faq_items" USING btree ("_order");
  CREATE INDEX "posts_blocks_faq_items_parent_id_idx" ON "posts_blocks_faq_items" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_faq_order_idx" ON "posts_blocks_faq" USING btree ("_order");
  CREATE INDEX "posts_blocks_faq_parent_id_idx" ON "posts_blocks_faq" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_faq_path_idx" ON "posts_blocks_faq" USING btree ("_path");
  CREATE INDEX "posts_blocks_callout_order_idx" ON "posts_blocks_callout" USING btree ("_order");
  CREATE INDEX "posts_blocks_callout_parent_id_idx" ON "posts_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_callout_path_idx" ON "posts_blocks_callout" USING btree ("_path");
  CREATE INDEX "posts_blocks_gallery_gallery_slides_order_idx" ON "posts_blocks_gallery_gallery_slides" USING btree ("_order");
  CREATE INDEX "posts_blocks_gallery_gallery_slides_parent_id_idx" ON "posts_blocks_gallery_gallery_slides" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_gallery_gallery_slides_image_idx" ON "posts_blocks_gallery_gallery_slides" USING btree ("image_id");
  CREATE INDEX "posts_blocks_gallery_order_idx" ON "posts_blocks_gallery" USING btree ("_order");
  CREATE INDEX "posts_blocks_gallery_parent_id_idx" ON "posts_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_gallery_path_idx" ON "posts_blocks_gallery" USING btree ("_path");
  CREATE INDEX "posts_blocks_gallery_gallery_gallery_sheet_idx" ON "posts_blocks_gallery" USING btree ("gallery_sheet_id");
  CREATE INDEX "posts_blocks_service_cards_service_paths_order_idx" ON "posts_blocks_service_cards_service_paths" USING btree ("_order");
  CREATE INDEX "posts_blocks_service_cards_service_paths_parent_id_idx" ON "posts_blocks_service_cards_service_paths" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_service_cards_items_order_idx" ON "posts_blocks_service_cards_items" USING btree ("_order");
  CREATE INDEX "posts_blocks_service_cards_items_parent_id_idx" ON "posts_blocks_service_cards_items" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_service_cards_order_idx" ON "posts_blocks_service_cards" USING btree ("_order");
  CREATE INDEX "posts_blocks_service_cards_parent_id_idx" ON "posts_blocks_service_cards" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_service_cards_path_idx" ON "posts_blocks_service_cards" USING btree ("_path");
  CREATE INDEX "posts_blocks_products_products_technical_notes_order_idx" ON "posts_blocks_products_products_technical_notes" USING btree ("_order");
  CREATE INDEX "posts_blocks_products_products_technical_notes_parent_id_idx" ON "posts_blocks_products_products_technical_notes" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_products_products_order_idx" ON "posts_blocks_products_products" USING btree ("_order");
  CREATE INDEX "posts_blocks_products_products_parent_id_idx" ON "posts_blocks_products_products" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_products_products_image_idx" ON "posts_blocks_products_products" USING btree ("image_id");
  CREATE INDEX "posts_blocks_products_order_idx" ON "posts_blocks_products" USING btree ("_order");
  CREATE INDEX "posts_blocks_products_parent_id_idx" ON "posts_blocks_products" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_products_path_idx" ON "posts_blocks_products" USING btree ("_path");
  CREATE INDEX "posts_blocks_case_studies_order_idx" ON "posts_blocks_case_studies" USING btree ("_order");
  CREATE INDEX "posts_blocks_case_studies_parent_id_idx" ON "posts_blocks_case_studies" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_case_studies_path_idx" ON "posts_blocks_case_studies" USING btree ("_path");
  CREATE INDEX "posts_blocks_posts_order_idx" ON "posts_blocks_posts" USING btree ("_order");
  CREATE INDEX "posts_blocks_posts_parent_id_idx" ON "posts_blocks_posts" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_posts_path_idx" ON "posts_blocks_posts" USING btree ("_path");
  CREATE INDEX "posts_blocks_studio_notes_notes_order_idx" ON "posts_blocks_studio_notes_notes" USING btree ("_order");
  CREATE INDEX "posts_blocks_studio_notes_notes_parent_id_idx" ON "posts_blocks_studio_notes_notes" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_studio_notes_notes_photo_idx" ON "posts_blocks_studio_notes_notes" USING btree ("photo_id");
  CREATE INDEX "posts_blocks_studio_notes_order_idx" ON "posts_blocks_studio_notes" USING btree ("_order");
  CREATE INDEX "posts_blocks_studio_notes_parent_id_idx" ON "posts_blocks_studio_notes" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_studio_notes_path_idx" ON "posts_blocks_studio_notes" USING btree ("_path");
  CREATE INDEX "posts_blocks_contact_form_order_idx" ON "posts_blocks_contact_form" USING btree ("_order");
  CREATE INDEX "posts_blocks_contact_form_parent_id_idx" ON "posts_blocks_contact_form" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_contact_form_path_idx" ON "posts_blocks_contact_form" USING btree ("_path");
  CREATE INDEX "posts_blocks_ticker_items_order_idx" ON "posts_blocks_ticker_items" USING btree ("_order");
  CREATE INDEX "posts_blocks_ticker_items_parent_id_idx" ON "posts_blocks_ticker_items" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_ticker_order_idx" ON "posts_blocks_ticker" USING btree ("_order");
  CREATE INDEX "posts_blocks_ticker_parent_id_idx" ON "posts_blocks_ticker" USING btree ("_parent_id");
  CREATE INDEX "posts_blocks_ticker_path_idx" ON "posts_blocks_ticker" USING btree ("_path");
  CREATE UNIQUE INDEX "posts_slug_idx" ON "posts" USING btree ("slug");
  CREATE INDEX "posts_hero_image_idx" ON "posts" USING btree ("hero_image_id");
  CREATE INDEX "posts_share_image_idx" ON "posts" USING btree ("share_image_id");
  CREATE INDEX "posts_updated_at_idx" ON "posts" USING btree ("updated_at");
  CREATE INDEX "posts_created_at_idx" ON "posts" USING btree ("created_at");
  CREATE UNIQUE INDEX "contact_rate_limits_key_idx" ON "contact_rate_limits" USING btree ("key");
  CREATE INDEX "contact_rate_limits_bucket_idx" ON "contact_rate_limits" USING btree ("bucket");
  CREATE INDEX "contact_rate_limits_expires_at_idx" ON "contact_rate_limits" USING btree ("expires_at");
  CREATE UNIQUE INDEX "content_imports_fingerprint_idx" ON "content_imports" USING btree ("fingerprint");
  CREATE INDEX "content_imports_updated_at_idx" ON "content_imports" USING btree ("updated_at");
  CREATE INDEX "content_imports_created_at_idx" ON "content_imports" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_case_studies_id_idx" ON "payload_locked_documents_rels" USING btree ("case_studies_id");
  CREATE INDEX "payload_locked_documents_rels_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("posts_id");
  CREATE INDEX "payload_locked_documents_rels_contact_rate_limits_id_idx" ON "payload_locked_documents_rels" USING btree ("contact_rate_limits_id");
  CREATE INDEX "payload_locked_documents_rels_content_imports_id_idx" ON "payload_locked_documents_rels" USING btree ("content_imports_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "header_navigation_order_idx" ON "header_navigation" USING btree ("_order");
  CREATE INDEX "header_navigation_parent_id_idx" ON "header_navigation" USING btree ("_parent_id");
  CREATE INDEX "header_navigation_page_idx" ON "header_navigation" USING btree ("page_id");
  CREATE INDEX "header_fast_lane_link_fast_lane_link_page_idx" ON "header" USING btree ("fast_lane_link_page_id");
  CREATE INDEX "header_contact_link_contact_link_page_idx" ON "header" USING btree ("contact_link_page_id");
  CREATE INDEX "footer_columns_links_order_idx" ON "footer_columns_links" USING btree ("_order");
  CREATE INDEX "footer_columns_links_parent_id_idx" ON "footer_columns_links" USING btree ("_parent_id");
  CREATE INDEX "footer_columns_links_page_idx" ON "footer_columns_links" USING btree ("page_id");
  CREATE INDEX "footer_columns_order_idx" ON "footer_columns" USING btree ("_order");
  CREATE INDEX "footer_columns_parent_id_idx" ON "footer_columns" USING btree ("_parent_id");
  CREATE INDEX "footer_bottom_link_bottom_link_page_idx" ON "footer" USING btree ("bottom_link_page_id");
  CREATE INDEX "site_settings_process_order_idx" ON "site_settings_process" USING btree ("_order");
  CREATE INDEX "site_settings_process_parent_id_idx" ON "site_settings_process" USING btree ("_parent_id");
  CREATE INDEX "site_settings_not_found_items_order_idx" ON "site_settings_not_found_items" USING btree ("_order");
  CREATE INDEX "site_settings_not_found_items_parent_id_idx" ON "site_settings_not_found_items" USING btree ("_parent_id");
  CREATE INDEX "site_settings_field_notes_order_idx" ON "site_settings_field_notes" USING btree ("_order");
  CREATE INDEX "site_settings_field_notes_parent_id_idx" ON "site_settings_field_notes" USING btree ("_parent_id");
  CREATE INDEX "site_settings_field_notes_photo_idx" ON "site_settings_field_notes" USING btree ("photo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "pages_hero_links" CASCADE;
  DROP TABLE "pages_modules_studio_items" CASCADE;
  DROP TABLE "pages_modules_work_items" CASCADE;
  DROP TABLE "pages_modules_work_aside_items" CASCADE;
  DROP TABLE "pages_modules_accessibility_items" CASCADE;
  DROP TABLE "pages_modules_services_items" CASCADE;
  DROP TABLE "pages_modules_fast_card_items" CASCADE;
  DROP TABLE "pages_modules_process_items" CASCADE;
  DROP TABLE "pages_modules_notes_items" CASCADE;
  DROP TABLE "pages_modules_agency_items" CASCADE;
  DROP TABLE "pages_modules_products_items" CASCADE;
  DROP TABLE "pages_modules_stories_items" CASCADE;
  DROP TABLE "pages_modules_contact_items" CASCADE;
  DROP TABLE "pages_modules_location_items" CASCADE;
  DROP TABLE "pages_modules_brainstorm_items" CASCADE;
  DROP TABLE "pages_modules_fast_items" CASCADE;
  DROP TABLE "pages_modules_essentials_items" CASCADE;
  DROP TABLE "pages_modules_closing_items" CASCADE;
  DROP TABLE "pages_modules_details_items" CASCADE;
  DROP TABLE "pages_modules_method_items" CASCADE;
  DROP TABLE "pages_modules_empty_items" CASCADE;
  DROP TABLE "pages_modules_ticker" CASCADE;
  DROP TABLE "pages_modules_hero_links" CASCADE;
  DROP TABLE "pages_portfolio_gallery_slides" CASCADE;
  DROP TABLE "pages_blocks_prose" CASCADE;
  DROP TABLE "pages_blocks_features_items" CASCADE;
  DROP TABLE "pages_blocks_features" CASCADE;
  DROP TABLE "pages_blocks_steps_items" CASCADE;
  DROP TABLE "pages_blocks_steps" CASCADE;
  DROP TABLE "pages_blocks_stats_items" CASCADE;
  DROP TABLE "pages_blocks_stats" CASCADE;
  DROP TABLE "pages_blocks_faq_items" CASCADE;
  DROP TABLE "pages_blocks_faq" CASCADE;
  DROP TABLE "pages_blocks_callout" CASCADE;
  DROP TABLE "pages_blocks_gallery_gallery_slides" CASCADE;
  DROP TABLE "pages_blocks_gallery" CASCADE;
  DROP TABLE "pages_blocks_service_cards_service_paths" CASCADE;
  DROP TABLE "pages_blocks_service_cards_items" CASCADE;
  DROP TABLE "pages_blocks_service_cards" CASCADE;
  DROP TABLE "pages_blocks_products_products_technical_notes" CASCADE;
  DROP TABLE "pages_blocks_products_products" CASCADE;
  DROP TABLE "pages_blocks_products" CASCADE;
  DROP TABLE "pages_blocks_case_studies" CASCADE;
  DROP TABLE "pages_blocks_posts" CASCADE;
  DROP TABLE "pages_blocks_studio_notes_notes" CASCADE;
  DROP TABLE "pages_blocks_studio_notes" CASCADE;
  DROP TABLE "pages_blocks_contact_form" CASCADE;
  DROP TABLE "pages_blocks_ticker_items" CASCADE;
  DROP TABLE "pages_blocks_ticker" CASCADE;
  DROP TABLE "pages_showcase_technical_notes" CASCADE;
  DROP TABLE "pages_showcase" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "_pages_v_version_hero_links" CASCADE;
  DROP TABLE "_pages_v_version_modules_studio_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_work_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_work_aside_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_accessibility_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_services_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_fast_card_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_process_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_notes_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_agency_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_products_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_stories_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_contact_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_location_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_brainstorm_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_fast_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_essentials_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_closing_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_details_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_method_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_empty_items" CASCADE;
  DROP TABLE "_pages_v_version_modules_ticker" CASCADE;
  DROP TABLE "_pages_v_version_modules_hero_links" CASCADE;
  DROP TABLE "_pages_v_version_portfolio_gallery_slides" CASCADE;
  DROP TABLE "_pages_v_blocks_prose" CASCADE;
  DROP TABLE "_pages_v_blocks_features_items" CASCADE;
  DROP TABLE "_pages_v_blocks_features" CASCADE;
  DROP TABLE "_pages_v_blocks_steps_items" CASCADE;
  DROP TABLE "_pages_v_blocks_steps" CASCADE;
  DROP TABLE "_pages_v_blocks_stats_items" CASCADE;
  DROP TABLE "_pages_v_blocks_stats" CASCADE;
  DROP TABLE "_pages_v_blocks_faq_items" CASCADE;
  DROP TABLE "_pages_v_blocks_faq" CASCADE;
  DROP TABLE "_pages_v_blocks_callout" CASCADE;
  DROP TABLE "_pages_v_blocks_gallery_gallery_slides" CASCADE;
  DROP TABLE "_pages_v_blocks_gallery" CASCADE;
  DROP TABLE "_pages_v_blocks_service_cards_service_paths" CASCADE;
  DROP TABLE "_pages_v_blocks_service_cards_items" CASCADE;
  DROP TABLE "_pages_v_blocks_service_cards" CASCADE;
  DROP TABLE "_pages_v_blocks_products_products_technical_notes" CASCADE;
  DROP TABLE "_pages_v_blocks_products_products" CASCADE;
  DROP TABLE "_pages_v_blocks_products" CASCADE;
  DROP TABLE "_pages_v_blocks_case_studies" CASCADE;
  DROP TABLE "_pages_v_blocks_posts" CASCADE;
  DROP TABLE "_pages_v_blocks_studio_notes_notes" CASCADE;
  DROP TABLE "_pages_v_blocks_studio_notes" CASCADE;
  DROP TABLE "_pages_v_blocks_contact_form" CASCADE;
  DROP TABLE "_pages_v_blocks_ticker_items" CASCADE;
  DROP TABLE "_pages_v_blocks_ticker" CASCADE;
  DROP TABLE "_pages_v_version_showcase_technical_notes" CASCADE;
  DROP TABLE "_pages_v_version_showcase" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "case_studies_blocks_prose" CASCADE;
  DROP TABLE "case_studies_blocks_features_items" CASCADE;
  DROP TABLE "case_studies_blocks_features" CASCADE;
  DROP TABLE "case_studies_blocks_steps_items" CASCADE;
  DROP TABLE "case_studies_blocks_steps" CASCADE;
  DROP TABLE "case_studies_blocks_stats_items" CASCADE;
  DROP TABLE "case_studies_blocks_stats" CASCADE;
  DROP TABLE "case_studies_blocks_faq_items" CASCADE;
  DROP TABLE "case_studies_blocks_faq" CASCADE;
  DROP TABLE "case_studies_blocks_callout" CASCADE;
  DROP TABLE "case_studies_blocks_gallery_gallery_slides" CASCADE;
  DROP TABLE "case_studies_blocks_gallery" CASCADE;
  DROP TABLE "case_studies_blocks_service_cards_service_paths" CASCADE;
  DROP TABLE "case_studies_blocks_service_cards_items" CASCADE;
  DROP TABLE "case_studies_blocks_service_cards" CASCADE;
  DROP TABLE "case_studies_blocks_products_products_technical_notes" CASCADE;
  DROP TABLE "case_studies_blocks_products_products" CASCADE;
  DROP TABLE "case_studies_blocks_products" CASCADE;
  DROP TABLE "case_studies_blocks_case_studies" CASCADE;
  DROP TABLE "case_studies_blocks_posts" CASCADE;
  DROP TABLE "case_studies_blocks_studio_notes_notes" CASCADE;
  DROP TABLE "case_studies_blocks_studio_notes" CASCADE;
  DROP TABLE "case_studies_blocks_contact_form" CASCADE;
  DROP TABLE "case_studies_blocks_ticker_items" CASCADE;
  DROP TABLE "case_studies_blocks_ticker" CASCADE;
  DROP TABLE "case_studies" CASCADE;
  DROP TABLE "posts_blocks_prose" CASCADE;
  DROP TABLE "posts_blocks_features_items" CASCADE;
  DROP TABLE "posts_blocks_features" CASCADE;
  DROP TABLE "posts_blocks_steps_items" CASCADE;
  DROP TABLE "posts_blocks_steps" CASCADE;
  DROP TABLE "posts_blocks_stats_items" CASCADE;
  DROP TABLE "posts_blocks_stats" CASCADE;
  DROP TABLE "posts_blocks_faq_items" CASCADE;
  DROP TABLE "posts_blocks_faq" CASCADE;
  DROP TABLE "posts_blocks_callout" CASCADE;
  DROP TABLE "posts_blocks_gallery_gallery_slides" CASCADE;
  DROP TABLE "posts_blocks_gallery" CASCADE;
  DROP TABLE "posts_blocks_service_cards_service_paths" CASCADE;
  DROP TABLE "posts_blocks_service_cards_items" CASCADE;
  DROP TABLE "posts_blocks_service_cards" CASCADE;
  DROP TABLE "posts_blocks_products_products_technical_notes" CASCADE;
  DROP TABLE "posts_blocks_products_products" CASCADE;
  DROP TABLE "posts_blocks_products" CASCADE;
  DROP TABLE "posts_blocks_case_studies" CASCADE;
  DROP TABLE "posts_blocks_posts" CASCADE;
  DROP TABLE "posts_blocks_studio_notes_notes" CASCADE;
  DROP TABLE "posts_blocks_studio_notes" CASCADE;
  DROP TABLE "posts_blocks_contact_form" CASCADE;
  DROP TABLE "posts_blocks_ticker_items" CASCADE;
  DROP TABLE "posts_blocks_ticker" CASCADE;
  DROP TABLE "posts" CASCADE;
  DROP TABLE "contact_rate_limits" CASCADE;
  DROP TABLE "content_imports" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "header_navigation" CASCADE;
  DROP TABLE "header" CASCADE;
  DROP TABLE "footer_columns_links" CASCADE;
  DROP TABLE "footer_columns" CASCADE;
  DROP TABLE "footer" CASCADE;
  DROP TABLE "site_settings_process" CASCADE;
  DROP TABLE "site_settings_not_found_items" CASCADE;
  DROP TABLE "site_settings_field_notes" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TABLE "contact_settings" CASCADE;
  DROP TYPE "public"."enum_pages_blocks_prose_theme";
  DROP TYPE "public"."enum_pages_blocks_features_theme";
  DROP TYPE "public"."enum_pages_blocks_features_variant";
  DROP TYPE "public"."enum_pages_blocks_steps_theme";
  DROP TYPE "public"."enum_pages_blocks_stats_theme";
  DROP TYPE "public"."enum_pages_blocks_faq_theme";
  DROP TYPE "public"."enum_pages_blocks_callout_theme";
  DROP TYPE "public"."enum_pages_blocks_gallery_theme";
  DROP TYPE "public"."enum_pages_blocks_gallery_gallery_mode";
  DROP TYPE "public"."enum_pages_blocks_gallery_gallery_direction";
  DROP TYPE "public"."enum_pages_blocks_service_cards_theme";
  DROP TYPE "public"."enum_pages_blocks_service_cards_service_mode";
  DROP TYPE "public"."enum_pages_blocks_products_theme";
  DROP TYPE "public"."enum_pages_blocks_case_studies_theme";
  DROP TYPE "public"."enum_pages_blocks_posts_theme";
  DROP TYPE "public"."enum_pages_blocks_studio_notes_theme";
  DROP TYPE "public"."enum_pages_blocks_studio_notes_notes_source";
  DROP TYPE "public"."enum_pages_blocks_contact_form_theme";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum_pages_portfolio_gallery_mode";
  DROP TYPE "public"."enum_pages_portfolio_gallery_direction";
  DROP TYPE "public"."enum__pages_v_blocks_prose_theme";
  DROP TYPE "public"."enum__pages_v_blocks_features_theme";
  DROP TYPE "public"."enum__pages_v_blocks_features_variant";
  DROP TYPE "public"."enum__pages_v_blocks_steps_theme";
  DROP TYPE "public"."enum__pages_v_blocks_stats_theme";
  DROP TYPE "public"."enum__pages_v_blocks_faq_theme";
  DROP TYPE "public"."enum__pages_v_blocks_callout_theme";
  DROP TYPE "public"."enum__pages_v_blocks_gallery_theme";
  DROP TYPE "public"."enum__pages_v_blocks_gallery_gallery_mode";
  DROP TYPE "public"."enum__pages_v_blocks_gallery_gallery_direction";
  DROP TYPE "public"."enum__pages_v_blocks_service_cards_theme";
  DROP TYPE "public"."enum__pages_v_blocks_service_cards_service_mode";
  DROP TYPE "public"."enum__pages_v_blocks_products_theme";
  DROP TYPE "public"."enum__pages_v_blocks_case_studies_theme";
  DROP TYPE "public"."enum__pages_v_blocks_posts_theme";
  DROP TYPE "public"."enum__pages_v_blocks_studio_notes_theme";
  DROP TYPE "public"."enum__pages_v_blocks_studio_notes_notes_source";
  DROP TYPE "public"."enum__pages_v_blocks_contact_form_theme";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum__pages_v_version_portfolio_gallery_mode";
  DROP TYPE "public"."enum__pages_v_version_portfolio_gallery_direction";
  DROP TYPE "public"."enum_case_studies_blocks_prose_theme";
  DROP TYPE "public"."enum_case_studies_blocks_features_theme";
  DROP TYPE "public"."enum_case_studies_blocks_features_variant";
  DROP TYPE "public"."enum_case_studies_blocks_steps_theme";
  DROP TYPE "public"."enum_case_studies_blocks_stats_theme";
  DROP TYPE "public"."enum_case_studies_blocks_faq_theme";
  DROP TYPE "public"."enum_case_studies_blocks_callout_theme";
  DROP TYPE "public"."enum_case_studies_blocks_gallery_theme";
  DROP TYPE "public"."enum_case_studies_blocks_gallery_gallery_mode";
  DROP TYPE "public"."enum_case_studies_blocks_gallery_gallery_direction";
  DROP TYPE "public"."enum_case_studies_blocks_service_cards_theme";
  DROP TYPE "public"."enum_case_studies_blocks_service_cards_service_mode";
  DROP TYPE "public"."enum_case_studies_blocks_products_theme";
  DROP TYPE "public"."enum_case_studies_blocks_case_studies_theme";
  DROP TYPE "public"."enum_case_studies_blocks_posts_theme";
  DROP TYPE "public"."enum_case_studies_blocks_studio_notes_theme";
  DROP TYPE "public"."enum_case_studies_blocks_studio_notes_notes_source";
  DROP TYPE "public"."enum_case_studies_blocks_contact_form_theme";
  DROP TYPE "public"."enum_case_studies_status";
  DROP TYPE "public"."enum_posts_blocks_prose_theme";
  DROP TYPE "public"."enum_posts_blocks_features_theme";
  DROP TYPE "public"."enum_posts_blocks_features_variant";
  DROP TYPE "public"."enum_posts_blocks_steps_theme";
  DROP TYPE "public"."enum_posts_blocks_stats_theme";
  DROP TYPE "public"."enum_posts_blocks_faq_theme";
  DROP TYPE "public"."enum_posts_blocks_callout_theme";
  DROP TYPE "public"."enum_posts_blocks_gallery_theme";
  DROP TYPE "public"."enum_posts_blocks_gallery_gallery_mode";
  DROP TYPE "public"."enum_posts_blocks_gallery_gallery_direction";
  DROP TYPE "public"."enum_posts_blocks_service_cards_theme";
  DROP TYPE "public"."enum_posts_blocks_service_cards_service_mode";
  DROP TYPE "public"."enum_posts_blocks_products_theme";
  DROP TYPE "public"."enum_posts_blocks_case_studies_theme";
  DROP TYPE "public"."enum_posts_blocks_posts_theme";
  DROP TYPE "public"."enum_posts_blocks_studio_notes_theme";
  DROP TYPE "public"."enum_posts_blocks_studio_notes_notes_source";
  DROP TYPE "public"."enum_posts_blocks_contact_form_theme";
  DROP TYPE "public"."enum_posts_status";`)
}
