# Postgres

The main data store for your Clay instance, the data is stored as follows:

## Schemas

The module uses three schemas: the default `public` schema, a `components` schema and a `layouts` schema. The two named ones are created by the migrations in `services/migrations`; each component has a dedicated table in `components` and each layout a dedicated table in `layouts`, both created at startup if they do not exist (the names come from the `components` and `layouts` folders of the instance, and from the dependencies named `clay-*`).

The migrations run at startup. Which ones have run is recorded in the `migrations` table, along with a hash of the file: **the files in `services/migrations` must never be edited**, only added to. A file that changed after it ran makes the next startup log `Hashes don't match for migrations` and stop there, before the tables are created; `setup()` does not reject, so the process goes on without them.

## Tables

Every table has an `id` and a `data` column:

  - `id`: the unique identifier of the component instance. Type `TEXT`, the primary key
  - `data`: the component/page/layout/list/user JSON object. Type `JSONB`

Layouts and pages have a `meta` column too (type `JSONB`), which holds the metadata of the page or layout. The `uris` table has a `data` column of type `TEXT` (the uri of the page) and a `url` column, the decoded url. The tables outside of `components` and `layouts` are `pages`, `uris`, `lists` and `users`.

Clay is fundamentally based on JSON documents and so we leverage the JSONB data type to maintain that architecture but allow for more complex querying of Clay data. For a nice walkthrough on how to query JSONB data [check out this article](https://hackernoon.com/how-to-query-jsonb-beginner-sheet-cheat-4da3aa5082a3).
