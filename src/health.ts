export function reportFailure(source: "client" | "server") {
  // Never forward a thrown value, request, URL or transcript.
  console.error(
    JSON.stringify({ level: "error", event: "app_failure", source }),
  );
}

export function health() {
  return {
    status: "ok",
    flags: {
      experimentalCriteria: process.env.GRADEAR_EXPERIMENTAL_CRITERIA === "1",
    },
  };
}
