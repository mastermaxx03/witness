This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Use Node.js 22.18.0 for local development. From the project root, run `nvm install` once and `nvm use` in each new shell.

Start the development server with one of the following commands.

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

## Background audits

Apply `db/workflow.sql` once to an existing database before deploying. A fresh install using `db/schema.sql` already includes both columns.

The run screen starts a Workflow SDK job. Once the audit shows Running, the tab can close. Recent audits opens the saved progress or report. For local tests, keep the Node 22 development server running.

Bright Data submissions are reserved per prompt, engine, model and trial. When a snapshot ID exists, retry resumes polling it. If a submission times out without returning an ID, the reservation blocks automatic resubmission. Check the Bright Data dashboard for that request before attempting recovery. Creating a separate new audit can incur new charges.
