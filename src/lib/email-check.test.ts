import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_AUTO_APPROVE_DOMAINS,
  emailDomainOf,
  initialAccountStatus,
  isAutoApproveDomain,
  isWellFormed,
  normaliseEmail,
  parseAutoApproveDomains,
  suggestDomain,
} from "@/lib/email-check";
import { autoApproveDomains } from "@/lib/email-mx";

describe("normaliseEmail / isWellFormed", () => {
  it("trims and lowercases", () => {
    expect(normaliseEmail("  Somchai@PKRU.ac.th ")).toBe("somchai@pkru.ac.th");
  });

  it("wants one @, something either side, and a domain with a dot", () => {
    expect(isWellFormed("a@b.co")).toBe(true);
    expect(isWellFormed("a@b.c")).toBe(false);
    expect(isWellFormed("a b@c.com")).toBe(false);
    expect(isWellFormed("a@@b.com")).toBe(false);
    expect(isWellFormed("no-at.com")).toBe(false);
  });
});

describe("auto-approval: only @pkru.ac.th technicians start active", () => {
  const allowed = parseAutoApproveDomains(undefined);

  it("defaults to pkru.ac.th alone", () => {
    expect(DEFAULT_AUTO_APPROVE_DOMAINS).toBe("pkru.ac.th");
    expect(allowed).toEqual(["pkru.ac.th"]);
  });

  it.each(["a@pkru.ac.th", "A@PKRU.AC.TH"])("approves a technician at %s", (email) => {
    expect(initialAccountStatus("technician", email, allowed)).toBe("active");
  });

  it.each(["a@chula.ac.th", "a@x.edu", "a@x.edu.th", "a@gmail.com"])(
    "leaves a technician at another institution or webmail pending: %s",
    (email) => {
      expect(initialAccountStatus("technician", email, allowed)).toBe("pending");
    }
  );

  it.each(["a@pkru.ac.th.evil.com", "a@xpkru.ac.th", "a@evil-pkru.ac.th", "a@mail.pkru.ac.th"])(
    "leaves a lookalike or subdomain pending: %s",
    (email) => {
      expect(initialAccountStatus("technician", email, allowed)).toBe("pending");
    }
  );

  it("takes the domain after the last @", () => {
    expect(emailDomainOf("a@b@pkru.ac.th")).toBe("pkru.ac.th");
    expect(emailDomainOf("no-at")).toBe("");
    expect(initialAccountStatus("technician", "pkru.ac.th@gmail.com", allowed)).toBe("pending");
    expect(isAutoApproveDomain("", allowed)).toBe(false);
  });

  it("leaves an org_admin request on @pkru.ac.th pending", () => {
    expect(initialAccountStatus("org_admin", "a@pkru.ac.th", allowed)).toBe("pending");
  });

  it("approves nobody when the list is set empty", () => {
    const none = parseAutoApproveDomains("");
    expect(none).toEqual([]);
    for (const email of ["a@pkru.ac.th", "a@chula.ac.th", "a@gmail.com"]) {
      expect(initialAccountStatus("technician", email, none)).toBe("pending");
    }
  });

  it("reads a comma list, trimmed and lowercased", () => {
    const two = parseAutoApproveDomains(" PKRU.ac.th , other.ac.th ,");
    expect(two).toEqual(["pkru.ac.th", "other.ac.th"]);
    expect(initialAccountStatus("technician", "a@other.ac.th", two)).toBe("active");
  });
});

describe("autoApproveDomains (AUTO_APPROVE_EMAIL_DOMAINS)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is pkru.ac.th when the variable is unset", () => {
    vi.stubEnv("AUTO_APPROVE_EMAIL_DOMAINS", undefined);
    expect(autoApproveDomains()).toEqual(["pkru.ac.th"]);
  });

  it("is empty when the variable is set empty", () => {
    vi.stubEnv("AUTO_APPROVE_EMAIL_DOMAINS", "");
    expect(autoApproveDomains()).toEqual([]);
  });
});

describe("suggestDomain", () => {
  it("offers the known domain a slip was meant to be", () => {
    expect(suggestDomain("gmial.com")).toBe("gmail.com");
    expect(suggestDomain("hotmial.com")).toBe("hotmail.com");
    expect(suggestDomain("pkru.ac.tth")).toBe("pkru.ac.th");
  });

  it("offers nothing for a known domain or one far from any", () => {
    expect(suggestDomain("gmail.com")).toBeNull();
    expect(suggestDomain("totally-different.org")).toBeNull();
  });
});
