# UI renewal
Stable V3 was verified on main before branching. User reported successful order/admin integration and reconnect regression. This branch only changes presentation, not SQLite schema, APIs, permissions or polling.

References: Starbucks Creative Expression (https://creative.starbucks.com/voice/) — functional ordering copy; Blue Bottle design ethos (https://bluebottlecoffee.com/our-story) — restraint; Dunkin redesign (https://news.dunkindonuts.com/blog/introducing-the-newly-redesigned-dunkin-mobile-app) — quick navigation. No third-party imagery copied. Product category pictograms are placeholders, not photographs. Search still matches existing name/English name logic; options and AI are out of scope.

Changes: remove promotional hero and decorative emoji, simplify Korean headings, neutral color palette, consistent 12/14/15/26 typography, reusable line icons and category visuals, compact menu cards and fixed navigation, coherent detail/cart/order styles, admin responsive CSS. QA: verify typecheck, tests, lint, iOS menu/detail/cart/orders, server outage/reconnect, admin web and status sync, small screens and accessibility text sizing. Android remains unverified.

## Retail layout iteration
White background, dark green, compact store context, underline categories, recommended horizontal strip using existing catalog badges (not computed sales rankings), full menu list, local original SVG product illustrations for all seven existing IDs. SVGs are illustrative, not actual photographs. No remote photo links or new dependencies. Product detail and cart share the same asset mapping. Verify Expo Image SVG rendering on iOS/Android/web and all UI regression cases before merge.
