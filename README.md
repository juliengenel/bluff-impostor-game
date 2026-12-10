This is the BLUFF — The Impostor Protocol MVP, built with Next.js and Supabase.

Copy `.env.example` to `.env.local` and fill in the public Supabase URL and publishable key before running the app.

## Supabase setup

The connection helpers are ready in `src/lib/supabase`. The database schema and secure RPC transitions are in `supabase/migrations/20261210120000_bluff_initial_schema.sql`.

In the Supabase dashboard:

1. Enable Anonymous sign-ins under Authentication → Providers.
2. Open SQL Editor and run the migration file above.
3. Confirm the tables and policies are created under Table Editor.

If the initial migration was already run before the room-code fix, also run `supabase/migrations/20261210124500_fix_room_code_generation.sql`.

The migration creates the room, player, game, assignment, clue, and vote tables, with RLS enabled. It also creates `create_room`, `join_room`, `start_game`, `submit_clue`, and `cast_vote` RPCs. Never put a `service_role` key in `.env` or browser code.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
