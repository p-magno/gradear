"use client";

import { createContext, useContext, type ReactNode } from "react";

const Credits = createContext<number | null>(null);

/** Only the number crosses from the static page to the planner. */
export function PublishedCredits({
  value,
  children,
}: {
  value: number;
  children: ReactNode;
}) {
  return <Credits value={value}>{children}</Credits>;
}

export function usePublishedCredits() {
  const value = useContext(Credits);
  if (value === null) throw new Error("Missing PublishedCredits");
  return value;
}
