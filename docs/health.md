# Application health

GET /api/health returns a non-cached status and public feature switches.
GRADEAR_EXPERIMENTAL_CRITERIA=1 enables the experimental criteria flag. The
future criteria UI must read the flag before rendering. Vercel environment changes
apply to new deployments. Never put personal data or tokens in flags.

To check the production deployment, set the Actions variable GRADEAR_HEALTH_URL
to the complete HTTPS URL ending in /api/health. The Vercel health workflow probes
twice an hour on the default branch. A failure uses GitHub Actions notifications.
Unset the variable to disable. No production URL is assumed.

In Vercel runtime logs filter for app_failure. Only client or server labels are
reported by the application. Check with npm run test:coverage and npm run test:e2e.
