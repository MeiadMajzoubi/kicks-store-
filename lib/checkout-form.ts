/*
 * The checkout form's fields and their checks. The browser runs them to show errors as you type;
 * the server runs the contact checks again, because a request can skip the browser.
 * Card fields are checked in the browser only and never sent: this is a demo store, no money moves.
 */

export type ContactFields = {
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  postcode: string;
};

export type CardFields = {
  cardNumber: string;
  expiry: string;
  cvc: string;
  cardName: string;
};

export type Fields = ContactFields & CardFields;

/* Card checks for the demo payment form: format only, no money ever moves. */

const digits = (value: string) => value.replace(/\D/g, "");

/** Luhn checksum, the check every real card number passes (4242 4242 4242 4242 does). */
export function isCardNumber(value: string) {
  const number = digits(value);
  if (number.length < 13 || number.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let digit = Number(number[number.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** "MM/YY", this month or later. */
export function isExpiry(value: string, now = new Date()) {
  const match = /^(\d{2})\s*\/\s*(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

export const isCvc = (value: string) => /^\d{3,4}$/.test(value.trim());

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/** "4242424242424242" → "4242 4242 4242 4242" while typing. */
export const formatCardNumber = (value: string) => digits(value).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");

/** "1228" → "12/28" while typing. */
export function formatExpiry(value: string) {
  const d = digits(value).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export const EMPTY_FIELDS: Fields = {
  email: "",
  firstName: "",
  lastName: "",
  address: "",
  city: "",
  postcode: "",
  cardNumber: "",
  expiry: "",
  cvc: "",
  cardName: "",
};

type Checks<T> = { [K in keyof T]: [(value: string) => boolean, string] };

const filled = (value: string) => value.trim() !== "";

/** Each contact field's check, and the message that says how to fix it. */
export const CONTACT_CHECKS: Checks<ContactFields> = {
  email: [isEmail, "Enter an email like name@example.com"],
  firstName: [filled, "Enter your first name"],
  lastName: [filled, "Enter your last name"],
  address: [filled, "Enter your street address"],
  city: [filled, "Enter your town or city"],
  postcode: [filled, "Enter your postcode"],
};

export const CARD_CHECKS: Checks<CardFields> = {
  cardNumber: [isCardNumber, "Enter a valid card number, for example 4242 4242 4242 4242"],
  expiry: [isExpiry, "Enter a future date as MM/YY"],
  cvc: [isCvc, "Enter the 3 or 4 digits on the back of the card"],
  cardName: [filled, "Enter the name on the card"],
};

/** Runs the checks and returns a message for each field that fails, in form order. */
export function findErrors<T extends Record<string, string>>(checks: Checks<T>, values: T) {
  const errors: Partial<Record<keyof T, string>> = {};
  for (const name of Object.keys(checks) as (keyof T)[]) {
    const [isValid, message] = checks[name];
    if (!isValid(values[name])) errors[name] = message;
  }
  return errors;
}
