# Homepage banners: verification

The homepage uses the banner list from the backend. With no published banners, it shows the built-in BikersBrain hero image.

1. Check the database targeted by the backend's `.env`. Local server processes use that configured database.
2. In `helmet_backend`, run `npx prisma migrate deploy` if the banner migration is pending, then `npm run dev`.
3. In `BikersBrain-Frontend`, run `npm run dev`.
4. Sign in as an admin and open `/admin/banners`.
5. Add a desktop image, an optional mobile image, image description, and store destination such as `/products?sale=true`. Turn on **Published** and save.
6. Check `/` on desktop and mobile. Add a second banner to test automatic rotation, arrows, dots, and swipe. Use the admin arrows to change slide order.

Recommended image sizes: desktop 1920 × 650 px; mobile 750 × 800 px. JPEG, PNG, and WebP uploads are supported up to 5 MB per image. Start and end dates are optional and use the admin's local time when entered.

The banner migration was applied to the configured production database on 13 December 2026. Admin changes made through the locally running backend will write to that production database.
