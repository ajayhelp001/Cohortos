# Design system

Aim for the clarity and density of Linear, Stripe, Attio and Vercel. Use light mode only. Default to CohortOS and “Teach better. Manage smarter.” Use tenant CSS variables with primary #635BDF and existing secondary #8270F5. Apply accessible contrast and safe fallbacks for missing assets across login and signed-in views.

Use Inter for body, Manrope for headings, Noto Sans Devanagari for Hindi and Geist Mono for numbers. Use Tailwind, shadcn/ui and Lucide. Keep motion subtle and honor reduced motion. Avoid excessive gradients, promotional banners, decorative cards and fabricated metrics.

## Phase 1 component inventory target

Build at least 25 reusable primitives as slices need them. Include button, icon button, input, label, select, checkbox, radio group, switch, textarea, date picker, form field, table, pagination, search, filter, tabs, badge, tooltip, menu, dialog, drawer, toast, skeleton, empty state, alert, sidebar and command palette.

- Use collapsible desktop navigation, mobile drawer, keyboard command palette and role-aware quick actions. Scope search on the server.
- Keep tables readable on small screens. Use real totals, descriptive headers, clear filters, pagination and distinct empty versus no-match messages.
- Label fields, associate errors, preserve input after failure and support keyboard operation, visible focus, dialog focus return and accessible status announcements.
- Check loading skeleton, empty, error/retry, permission denied, success and mobile layout on each screen. Test both Hindi and English using translation files. Verify weak-network behavior and actual task completion time.

See DEVELOPMENT-PROGRESS.md for the observed UI baseline. These targets describe acceptance criteria.

## Required interaction standards for every screen

- Keep globals.css limited to Tailwind directives. Use Tailwind utilities and tenant tokens for all controls, including focus, autofill and disabled states.
- Reuse SelectField and style both trigger and open list. Preserve keyboard selection, active and selected states, and keep actions accessible.
- Use centered dialogs for record forms. Lock background scrolling, keep actions visible, split long forms into short steps and retain entries on Back. On short screens scroll only the fields.
- Use ValidatedForm, Input, Hint and Notice. Show specific inline errors together and focus the first invalid field. Use Sonner for outcomes and warnings. Keep modal errors visible inside the dialog. Avoid native validation and confirmation popups.
- Use existing Tailwind motion tokens (110-240 ms) for navigation, pages, buttons, steps, feedback, dropdowns and dialog entry/exit. Reuse useDialogMotion. Respect reduced motion. Verify keyboard, desktop and mobile behavior.

## Academy dashboard

Use a warm #ECEBE8 canvas with inset white navigation and panels. Use the academy primary for active navigation and main actions, and secondary for selected submenus and dashboard highlights. Choose readable foregrounds for both. Load Inter and Manrope locally. Keep charts keyboard accessible with a table view. Animate real data only and respect reduced motion.

Use --ink on --brand and --ink2 on --brand2 for labels, icons and active navigation. Branding supports independent primaryText and secondaryText overrides. Null means automatic. Show a contrast warning below 4.5 to 1.

ID card overrides take priority per academy. Unset header and accent follow primary and secondary branding. Header text uses its override, automatic contrast with a custom header, or normal brand foreground with the default header. Keep the QR opaque and independent of custom colors.

Use shared Input or Field with type="date" or type="time" for all date and time fields. Use Picker for custom navigation triggers. Keep pickers in floating popovers so opening them preserves surrounding layout.

## Record creation, editing and confirmation

Open create and edit forms as full workspace pages. Use centered dialogs for confirmation prompts. Management listings should expose role-scoped actions and filters appropriate to the data. Linked or historical records require the applicable module's archive, reversal or dependency workflow before removal.
