# ELENOR code structure

`app.js` loads the environment, connects MongoDB and starts the server. `src/app.js` builds the Express application and can be imported without opening a port or connecting the database.

| Folder | Responsibility |
| --- | --- |
| `src/routes` | URL, HTTP method and middleware order; delegates to named handlers. |
| `src/controllers` | Reads request data, coordinates model/service calls, renders views or redirects. |
| `src/models` | Mongoose schema, field constraints and persistence definitions. |
| `src/services` | Reusable domain logic: authentication/session creation, OTP issuance and hashing, Google client setup, address validation, product catalog, referrals, user access changes and admin sorting. |
| `src/middleware` | Authentication guards, CSRF checks, request preparation and error handling. |
| `src/config` | Database connection and session cookie configuration. |
| `src/views` | EJS templates for customer and admin screens. |
| `src/public` | Browser JavaScript, CSS and images. |

Request flow: route → middleware → controller → service/model → view or redirect.

For example, `POST /admin/users/:id/access` runs through the admin authentication guard, then `adminController.updateUserAccess` validates the request and calls `userService.setUserBlocked`. The service updates the account and revokes customer sessions when blocking. The controller redirects back to the user list.

To change user sorting, edit `src/services/adminUserService.js`. To change signup OTP issuance, edit `src/services/authService.js`; its route remains in `src/routes/authRoutes.js`.

Customer and admin cookies remain separate. Existing paths, form fields, validation, OTP deadlines and redirects are preserved. Keep `.env` private; it is not part of this refactor.

Run with `npm start`. The default port is 3000; set `PORT=3100` to use the current local address.

## Homepage content and notifications

Admin → Banners manages the main banner text and 11 homepage image slots. Images are uploaded as JPEG, PNG, or WebP (up to 2 MB each), validated on the server and saved per slot in MongoDB through the Banner model. Existing images provide defaults; Restore original removes an override. Admin authentication and CSRF protect every update. Product catalog images remain part of the product catalog.

Guest visitors can open /home, /products and individual product pages. Cart viewing and updates require a valid customer login. Verified email registration redirects to /login without creating a signed-in session; Google sign-in continues to /home.

Session flash messages are displayed by the shared toast template after successful login, registration, profile/password/email edits, address changes, cart changes and banner updates. Browser assets are in public/css/toast.css and public/js/toast.js.

Run npm test for isolated feature checks with mock database records and no real emails.

## Category and product management

Admin → Categories supports add/edit and soft delete, literal backend name search, clear/cancel search, 10-row backend pagination and descending creation-date order with an ID tie-breaker. Admin → Products supports add/edit and soft delete with category, price, stock, description and photos. Deleted categories and their products are excluded from the public catalog; no records are physically removed.

The browser crops photos using an 800 × 800 canvas, with zoom and horizontal/vertical controls, then encodes resized JPEGs before submission. Saving a new or edited product requires 3–8 images; the server checks JPEG format, dimensions, size and saved-image ownership. Product photos are stored in MongoDB and served from /product-images/:id/:index. Normal product queries omit image data. The admin product form has a 12 MB request limit.

The old three-item static catalog is imported idempotently at startup, preserving existing slugs, descriptions and original photos. Imported products keep their one original photo until edited; editing requires adding enough photos to meet the new three-image minimum. Soft-deleted imports are not recreated on restart.

Catalog files: Category/Product models, catalogValidation/catalogService/productService/catalogSeed services, catalogController/productImageController, catalogRoutes, catalogList/catalogForm views and catalog.js/catalog.css browser assets. npm test includes isolated CRUD, search, pagination, image and deletion checks with mock storage.

## Customer storefront and cart

/products combines escaped backend search (name, description and category), category/brand/price filters, five sorting modes and 12-item server pagination in one MongoDB aggregation. Discounted prices determine price filters and sorting. Deleted, blocked and unlisted products or categories are excluded. Query state is preserved in pagination and category links.

Details include image zoom, category breadcrumbs, stock, admin-entered highlights, discounts and optional per-product coupons. Reviews are persisted in the Review model, one per customer/product; summary ratings are calculated from saved reviews. The browser checks product availability every 15 seconds and on returning to the tab. Refreshes and product actions also recheck availability and redirect to the listing if hidden.

User.wishlist stores product IDs. Adding an available product to the session cart removes it from the saved wishlist. Quantity mutations enforce stock and a maximum of 10 units per product; unavailable cart items remain removable and block checkout review. /checkout revalidates the entire cart server-side and presents an order review only; payment and order placement are not implemented and stock is not reserved by the cart.

Admin product forms provide brand, listing/block status, discount, highlights and an optional coupon with a UTC expiry. Coupon totals are recalculated server-side on each cart/checkout view. Storefront services: productService, shopValidation, cartService and reviewService. Browser behavior and styles: storefront.js/storefront.css.

## Editorial homepage and separate search

The homepage now uses editorial.css/editorial.js: floating product photographs, three rotating hero banners, an animated category ticker and an automatically scrolling product rail, with manual controls, pause buttons and reduced-motion support. Existing Admin → Banners slots still control hero/editorial images and first-slide text.

Search lives at /search; /products contains category navigation and separate full-height Filter/Sort dialogs rather than an inline search form. Search terms on legacy /products?q= URLs redirect to /search. Search/category/skin/price/sort state is retained across forms and pagination. Skin filters use saved Product.skinTypes; no suitability is guessed for existing products. Admin product editing exposes the skin-type selection.

The five canonical categories are Serums, Cleansers, Toners, Night Creams and Perfumes. The startup migration renames the three old default categories without deleting their products, creates the missing categories, and upgrades only untouched single-photo starter products to three images. Existing uploaded galleries, prices, stock, slugs and soft-delete states are preserved. Cleansers and Toners remain empty until real products are added by the admin.

Price bands are lower-inclusive and upper-exclusive: 0–500, 500–1000, 1000–2000, 2000–5000 and 5000+. Popularity is sorted by saved review count, average rating and recency; it does not invent sales figures. Generated ELENOR product views and category photographs are project assets under public/images/catalog.

All three rotating hero slide texts are editable under Admin → Banners, using hero-copy, slide-2-copy and slide-3-copy. The existing image slots supply the floating artwork and editorial banners.

## Volume variants and sample reviews

Every product supports Travel size (30 ml), Standard size (100 ml) and Large size (200 ml). Product.variants stores optional travel/large price overrides, optional per-size stock limits and availability. Standard size uses the main product price. Blank overrides preserve existing pricing; all variants share the original total stock. Admin product editing exposes these controls.

Cart session keys retain the old bare slug for Standard and use slug~travel or slug~large for other sizes. Old carts continue to work. Price/discount/coupon totals and stock are always recalculated server-side for the selected size; the total of all sizes may not exceed product stock or the 10-unit product limit. Cart and checkout identify the chosen size.

Product.demoReviews contains clearly labeled illustrative ratings and written comments for layout preview. These are not customer submissions, are not stored in Review, and are never included in genuine rating averages or popularity. Customers can still submit their own real reviews normally.

Product details use accessible radio cards for 30/100/200 ml. The selected size heading, price and stock update together. The external quantity stepper is associated with the Add to Bag form; POST action=add accepts quantity (default 1 for legacy cards), adds it to existing size quantity, and enforces both per-size and shared product limits server-side.
