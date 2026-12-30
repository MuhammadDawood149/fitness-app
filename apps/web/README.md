# apps/web

The EasyFit website (Next.js, only plain files): home, privacy, terms, delete account, contact.
The privacy policy and terms are read from `docs/legal`, so there is only one text.

```
npm run dev --workspace=apps/web
```

"Delete account" needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in
`apps/web/.env.local` (see `.env.example`).
