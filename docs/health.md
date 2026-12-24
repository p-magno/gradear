# Application health

GET /api/health returns a non-cached status and public feature switches.
GRADEAR_EXPERIMENTAL_CRITERIA=1 enables the experimental criteria flag. The
future criteria UI must read the flag before rendering. Vercel environment changes
apply to new deployments. Never put personal data or tokens in flags.

NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE=1 is a public flag that enables the
questionnaire invitation shown after the student imports a transcript, the open
page /avaliar with the links to it, and the deletion request form on the Privacy
page. Without it /avaliar answers 404.

GRADEAR_INBOX_TOKEN is a secret set only in Vercel Production, with Contents
write permission restricted to p-magno/gradear-dados. POST /api/questionnaire
and POST /api/questionnaire/delete use it to write submissions and deletion
requests to the orphan inbox branch of the private gradear-dados repository,
and neither route logs request bodies, IP addresses or headers.

To check the production deployment, set the Actions variable GRADEAR_HEALTH_URL
to the complete HTTPS URL ending in /api/health. The Vercel health workflow probes
twice an hour on the default branch. A failure uses GitHub Actions notifications.
Unset the variable to disable. No production URL is assumed.

In Vercel runtime logs filter for app_failure. Only client or server labels are
reported by the application. Check with npm run test:coverage and npm run test:e2e.
