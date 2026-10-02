export default function Home() {
  return (
    <main>
      <p className="eyebrow">Service Booking · Development</p>
      <h1>Great service starts with a solid foundation.</h1>
      <p>
        A place for customers to request services, operators to coordinate work,
        and technicians to keep everyone informed.
      </p>
      <section aria-labelledby="setup-heading">
        <h2 id="setup-heading">First step: the environment</h2>
        <p>
          This app runs on Next.js and TypeScript, with PostgreSQL for storage.
          Booking features will come in later lessons.
        </p>
        <a href="/api/health">Check database connectivity <span aria-hidden="true">→</span></a>
      </section>
    </main>
  );
}
