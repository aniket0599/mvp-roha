import { expect, test } from "@playwright/test";
import { ageOn, birthdayProblem, indiaToday } from "../../src/lib/profile/age";
import { validateDetails } from "../../src/lib/profile/rules";

// The same table as supabase/tests/database/60_people_profiles.test.sql.
const AGES: [string, string, number][] = [
  ["2008-02-29", "2026-02-28", 17],
  ["2008-02-29", "2026-03-01", 18],
  ["2008-02-29", "2028-02-28", 19],
  ["2008-02-29", "2028-02-29", 20],
  ["2008-12-23", "2026-12-22", 17],
  ["2008-12-23", "2026-12-23", 18],
  ["1998-03-14", "2026-03-13", 27],
  ["1998-03-14", "2026-03-14", 28],
  ["2000-01-01", "2026-12-31", 26],
  ["2000-12-31", "2026-12-30", 25],
];

test("age across birthdays and leap years", () => {
  for (const [birth, today, age] of AGES) expect(ageOn(birth, today), `${birth} on ${today}`).toBe(age);
});

test("the date in India: 00:30 IST on the birthday is already 18", () => {
  const at = indiaToday(new Date("2026-12-22T19:00:00Z"));
  expect(at).toBe("2026-12-23");
  expect(indiaToday(new Date("2026-12-22T18:29:59Z"))).toBe("2026-12-22");
  expect(birthdayProblem("2008-12-23", at)).toBeNull();
  expect(birthdayProblem("2008-12-24", at)).toContain("18 and over");
});

test("each bad birthday says what's wrong", () => {
  const today = "2026-12-23";
  expect(birthdayProblem("", today)).toBe("Add your birthday.");
  expect(birthdayProblem("2001-02-31", today)).toContain("doesn't exist");
  expect(birthdayProblem("2027-01-01", today)).toContain("hasn't happened");
  expect(birthdayProblem("1920-01-01", today)).toContain("100 years");
});

test("interests: 1 to 8", () => {
  const ok = { birthDate: "1998-03-14", profession: "" };
  expect(validateDetails({ ...ok, interests: [] }).errors.interests).toBeTruthy();
  expect(validateDetails({ ...ok, interests: ["a"] }).errors).toEqual({});
  expect(validateDetails({ ...ok, interests: [..."abcdefgh"] }).errors).toEqual({});
  expect(validateDetails({ ...ok, interests: [..."abcdefghi"] }).errors.interests).toContain("8");
  expect(validateDetails({ ...ok, interests: ["a"], profession: "x".repeat(61) }).errors.profession).toBeTruthy();
});
