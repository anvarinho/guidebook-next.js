# Frontend plan for image viewing, tour reviews and image descriptions

## 1. Full-screen image viewer

Add a shared viewer to the existing `TourGallery.tsx` and `PlaceGallery.tsx`. Clicking or tapping the main photo opens the viewer at the current image. Keep the inline gallery and its thumbnails available.

- Provide previous and next buttons, an image counter, swipe navigation and visible close controls. Support arrow keys and Escape, keep focus inside the open dialog, and return focus to the trigger on close.
- Use the existing image URL helpers and responsive image sizes. Load the viewer and larger photo only when opened. Keep the inline hero image on its existing loading path.
- Show the localized caption inside the viewer when available. Handle a single image or a failed image request without breaking navigation.
- Verify keyboard and touch navigation, focus restoration, and that the initial page load does not request full-screen images.

## 2. Image descriptions

Add optional localized `alt` and `caption` values per image. Use a stable media ID, or the existing image URL where it uniquely identifies the image. Keep gallery order separate from metadata so rearranging photos preserves their descriptions.

- Show the caption under the active photo and in the full-screen viewer. Use alt text to describe meaningful visual content for screen readers. Give decorative thumbnails empty alt text and label their buttons.
- Render the requested language first, then the default language. Omit missing captions and keep the existing gallery alt fallback for older images. Reuse applicable article alt-text logic from `src/lib/articleImageAlt.ts`.
- Confirm whether the API already exposes photo metadata. If it doesn't, extend the content response and admin editing flow alongside the frontend. Keep existing image-only records compatible.
- Verify translated descriptions, missing metadata, and metadata after reordering. Add captions to the most visited tours and places first.

## 3. Tour reviews

Add a reviews section to the tour detail page after the itinerary and before the final booking prompt. Start with published reviews. Display the average and count when present, with each review's rating, public display name, date and text. Use a localized empty state for tours with no reviews.

- Audit the existing reviews collection, API and `src/lib/getReviews.tsx`. Confirm that reviews can be associated with a stable tour ID and filtered to published entries. Reuse the existing model and API where possible.
- Fetch approved reviews for the current tour through the server-side content API path. Start with a small page of results and support loading more. Keep the tour page usable if the reviews API fails.
- If visitor submissions are in scope for a later phase, define who can submit, how reviews are moderated, and how duplicate or abusive submissions are handled. Only show a verified booking badge when tied to a verified booking record.
- Verify tour isolation, published-only visibility, rating summaries, pagination, and empty and error states.

## Delivery order

1. Add the shared viewer and verify it on place and tour pages.
2. Add metadata support and publish descriptions on a small set of pages.
3. Add published tour reviews after confirming the data contract.

Before release, check one tour and one place in English and a second locale on desktop and mobile. Compare gallery request counts and page load performance with the current pages.
