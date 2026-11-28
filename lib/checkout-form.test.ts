import { describe, expect, test } from "vitest";
import {
  CONTACT_CHECKS,
  findErrors,
  formatCardNumber,
  formatExpiry,
  isCardNumber,
  isCvc,
  isEmail,
  isExpiry,
} from "@/lib/checkout-form";

// A fixed "today" (Monday 26 October 2026), so date tests give the same answer every day.
const MONDAY = new Date(2026, 9, 26);

describe("isCardNumber", () => {
  test("accepts the demo card", () => {
    expect(isCardNumber("4242 4242 4242 4242")).toBe(true);
  });

  test("accepts it without spaces", () => {
    expect(isCardNumber("4242424242424242")).toBe(true);
  });

  test("rejects a wrong card", () => {
    expect(isCardNumber("1234 5678 9012 3456")).toBe(false);
  });

  test("rejects a number that is too short", () => {
    expect(isCardNumber("4242")).toBe(false);
  });
});

describe("isCvc", () => {
  test("accepts 3 or 4 digits", () => {
    expect(isCvc("123")).toBe(true);
    expect(isCvc("1234")).toBe(true);
  });

  test("rejects 2 digits", () => {
    expect(isCvc("12")).toBe(false);
  });

  test("rejects letters", () => {
    expect(isCvc("abc")).toBe(false);
  });
});

describe("isExpiry", () => {
  test("accepts a future date", () => {
    expect(isExpiry("12/30", MONDAY)).toBe(true);
  });

  test("accepts this month", () => {
    expect(isExpiry("10/26", MONDAY)).toBe(true);
  });

  test("rejects last month", () => {
    expect(isExpiry("09/26", MONDAY)).toBe(false);
  });

  test("rejects month 13 and a missing slash", () => {
    expect(isExpiry("13/30", MONDAY)).toBe(false);
    expect(isExpiry("1230", MONDAY)).toBe(false);
  });
});

describe("isEmail", () => {
  test("accepts a normal address", () => {
    expect(isEmail("name@example.com")).toBe(true);
  });

  test("rejects an address without @ or a dot", () => {
    expect(isEmail("name.example.com")).toBe(false);
    expect(isEmail("name@example")).toBe(false);
  });
});

describe("formatting while typing", () => {
  test("groups card digits in fours", () => {
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
  });

  test("adds the slash to the expiry date", () => {
    expect(formatExpiry("1230")).toBe("12/30");
    expect(formatExpiry("12")).toBe("12");
  });
});

describe("findErrors", () => {
  const good = { email: "a@b.co", firstName: "Sam", lastName: "Lee", address: "1 High St", city: "Leeds", postcode: "LS1" };

  test("no errors for a filled-in form", () => {
    expect(findErrors(CONTACT_CHECKS, good)).toEqual({});
  });

  test("an error for each field that fails, with how to fix it", () => {
    expect(findErrors(CONTACT_CHECKS, { ...good, email: "nope", city: "  " })).toEqual({
      email: "Enter an email like name@example.com",
      city: "Enter your town or city",
    });
  });
});
