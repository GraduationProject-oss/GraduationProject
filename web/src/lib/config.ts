export const config = {
  /** "mock" serves the contract fixtures; "api" calls the live Express service (WEB-02). */
  dataSource: (process.env.NEXT_PUBLIC_DATA_SOURCE === "api" ? "api" : "mock") as "api" | "mock",
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000",
};
