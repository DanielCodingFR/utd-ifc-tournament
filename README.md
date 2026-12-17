# IFC tournament for Vercel

This is a separate deployment from the laptop edition. It starts with an empty roster and does not import registrations. Keep the original Phi Delt site and payment database separate.

1. Check free plan eligibility and available project slots first. In a dedicated Supabase project, run setup.sql once in SQL Editor. Leave the Data API enabled. The script creates one table with access restricted to the server.
2. Use this folder as the root of a new private GitHub repository. Import it as a new Vercel project with the Other preset and public as the output directory. No build command is needed.
3. Before deploying, set production environment variables SUPABASE_URL (project URL), SUPABASE_SECRET_KEY (server-only sb_secret_ key), and ADMIN_PASSWORD (unique random password, at least 16 characters). Keep credentials out of Git and the public folder. Do not share production secrets with previews.
4. Verify the registration page and admin sign-in on the deployment URL. Try two test teams and run the bracket. Clear the bracket, remove the test teams, and reopen registration. Add only ifc.utdphidelt.com in the new project's domain settings after approval. Leave the apex and www records unchanged.

Registration is open to anyone with the address. Email addresses are not verified. Admin sessions last 12 hours. Use Sign out before sharing a device. Active tabs poll every four seconds. Monitor host usage and keep player details private. The hosted handler was tested with simulated storage. Live deployment and database permissions still need verification.
