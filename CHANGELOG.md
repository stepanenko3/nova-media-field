# Release Notes

## 4.0.1

- Fixed: in the form, thumbnails were stretched (73×160 px in Nova 5's form column): the grid had up to 4 columns
  by screen width in a ~340 px column, with a fixed height. Columns now follow the space the field has and
  thumbnails are square.
- New files show their file name (highlighted, "marked for upload" in the tooltip) instead of the cut-off label
  "This i…", and long names are truncated with an ellipsis.

## 4.0.0 (unreleased)

- Requires PHP 8.2+, Laravel 12 or 13, Nova 5, spatie/laravel-medialibrary 11.17.1+ and
  stepanenko3/nova-filemanager 8 (#91).
- Security: the regenerate route only had the `nova` middleware (no authentication); it now uses `nova:api`.
- Security: reordering used the media IDs from the request as they were, so it could change the order of
  other models' media; only this model's media in this collection are reordered now.
- Fixed: deleting media used a query, so the files stayed on the disk; media models are deleted now (files removed),
  and only in this collection.
- Fixed: picking files in the file manager crashed ("Invalid time value") and added broken entries.
- Fixed: new files all got the same order.
- Fixed (#1): files added to an empty field could not be sorted.
- Fixed: Nova 5 icons (Heroicons v2), `Errors` from `laravel-nova` (Nova 5 removed form-backend-validation),
  an undefined `error` in the gallery item, `temporary()` URL keys (`detail`, conversions).
- `rules()` / `singleMediaRules()` accept any single rule object; `temporary()` accepts any `DateTimeInterface`.
- A model without `HasMedia` gets a clear error (#5).
- Build: Vite 8; removed Inertia 0.x, sass, form-backend-validation, pinia (comes with the file manager).
- Tests: PHPUnit with Media Library on SQLite (Nova stub), a JSDOM test of the built field, CI.
- The Nova Composer repository is now `https://nova.laravel.com`.
