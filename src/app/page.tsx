import { SITE_DESCRIPTION, SITE_NAME } from "./site";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-3xl font-bold">{SITE_NAME}</h1>
      <p className="mt-4">{SITE_DESCRIPTION}</p>
      <p className="mt-2 text-sm">Em construção.</p>
    </main>
  );
}
