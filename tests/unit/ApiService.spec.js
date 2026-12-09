import axios from "axios";
import { vi } from "vitest";
import apiService from "@/services/api-service.js";

const RATES_URL_PATTERN =
  /^\/ccup\/api\/claims\.supportDocIntegration\/getNtPrices\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("api-service getNitaopRates", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("gets the rates from the uuid-suffixed endpoint and returns the response", async () => {
    const response = { status: 200, headers: {}, data: { returnCode: 0, priceList: {} } };
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue(response);

    const result = await apiService.getNitaopRates();

    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getSpy.mock.calls[0][0]).toMatch(RATES_URL_PATTERN);
    expect(result).toBe(response);
  });

  it("sends a different uuid on each call", async () => {
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates();
    await apiService.getNitaopRates();

    const [first, second] = getSpy.mock.calls.map(([url]) => url);
    expect(first).toMatch(RATES_URL_PATTERN);
    expect(second).toMatch(RATES_URL_PATTERN);
    expect(first).not.toBe(second);
  });

  it("puts Content-Type on the outgoing request when run through real axios", async () => {
    const sentHeaders = {};
    vi.spyOn(XMLHttpRequest.prototype, "open").mockImplementation(() => {});
    vi.spyOn(XMLHttpRequest.prototype, "setRequestHeader").mockImplementation((name, value) => {
      sentHeaders[name] = value;
    });
    const sendSpy = vi.spyOn(XMLHttpRequest.prototype, "send").mockImplementation(() => {});

    apiService.getNitaopRates().catch(() => {});

    await vi.waitFor(() => expect(sendSpy).toHaveBeenCalledTimes(1));
    expect(sentHeaders["Content-Type"]).toBe("application/json");
  });

  it("keeps the body and ETag of a 200, and sends the ETag as If-None-Match next time", async () => {
    const data = { returnCode: 0, priceList: { lunchPrice: "26.50" } };
    const getSpy = vi
      .spyOn(axios, "get")
      .mockResolvedValue({ status: 200, headers: { etag: '"v1"' }, data });

    await apiService.getNitaopRates();
    await apiService.getNitaopRates();

    expect(getSpy.mock.calls[0][1].headers["If-None-Match"]).toBeUndefined();
    expect(getSpy.mock.calls[1][1].headers["If-None-Match"]).toBe('"v1"');
  });

  it("returns the kept body on a 304", async () => {
    const data = { returnCode: 0, priceList: { lunchPrice: "26.50" } };
    vi.spyOn(axios, "get")
      .mockResolvedValueOnce({ status: 200, headers: { etag: '"v1"' }, data })
      .mockResolvedValueOnce({ status: 304, headers: { etag: '"v1"' }, data: "" });

    await apiService.getNitaopRates();
    const result = await apiService.getNitaopRates();

    expect(result.status).toBe(304);
    expect(result.data).toEqual(data);
  });

  it("treats a 304 as success, not an error", async () => {
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates();

    const { validateStatus } = getSpy.mock.calls[0][1];
    expect(validateStatus(304)).toBe(true);
    expect(validateStatus(200)).toBe(true);
    expect(validateStatus(404)).toBe(false);
  });

  it("keeps nothing when the response has no ETag", async () => {
    const getSpy = vi
      .spyOn(axios, "get")
      .mockResolvedValue({ status: 200, headers: {}, data: { returnCode: 0 } });

    await apiService.getNitaopRates();
    await apiService.getNitaopRates();

    expect(getSpy.mock.calls[1][1].headers["If-None-Match"]).toBeUndefined();
  });

  it("sends the captcha token as X-Authorization, which msp-service requires", async () => {
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates("token123");

    expect(getSpy.mock.calls[0][1].headers["X-Authorization"]).toBe("Bearer token123");
  });

  it("still sends the request when storage cannot be read", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates();

    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getSpy.mock.calls[0][1].headers["If-None-Match"]).toBeUndefined();
  });

  it("still returns the response when storage cannot be written", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const response = { status: 200, headers: { etag: '"v1"' }, data: { returnCode: 0 } };
    vi.spyOn(axios, "get").mockResolvedValue(response);

    await expect(apiService.getNitaopRates()).resolves.toBe(response);
  });
});
