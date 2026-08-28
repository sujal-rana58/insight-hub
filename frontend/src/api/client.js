import { useState, useEffect, useCallback } from "react";

const API_URL = import.meta.env.VITE_API_URL || "";

class ApiClient {
  constructor(baseURL) {
    this.baseURL = baseURL;
  }

  getToken() {
    return localStorage.getItem("ih_token");
  }

  setToken(token) {
    localStorage.setItem("ih_token", token);
  }

  clearToken() {
    localStorage.removeItem("ih_token");
  }

  async request(method, url, data, options = {}) {
    const headers = { "Content-Type": "application/json", ...options.headers };
    const token = this.getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const config = { method, headers };
    if (data && method !== "GET") config.body = JSON.stringify(data);

    const response = await fetch(`${this.baseURL}${url}`, config);

    if (response.status === 401) {
      this.clearToken();
      window.location.href = "/login";
      throw new Error("Session expired");
    }

    const json = await response.json();
    if (!response.ok) {
      const err = new Error(json.message || "Request failed");
      err.status = response.status;
      err.errors = json.errors;
      throw err;
    }
    return json;
  }

  get(url, options) {
    return this.request("GET", url, null, options);
  }
  post(url, data, options) {
    return this.request("POST", url, data, options);
  }
  put(url, data, options) {
    return this.request("PUT", url, data, options);
  }
  delete(url, options) {
    return this.request("DELETE", url, null, options);
  }

  async stream(url, data, onChunk, onDone) {
    const headers = { "Content-Type": "application/json" };
    const token = this.getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const response = await fetch(`${this.baseURL}${url}`, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const json = await response.json();
      throw new Error(json.message || "Stream request failed");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        try {
          const parsed = JSON.parse(line.slice(6));
          if (parsed.error) throw new Error(parsed.error);
          if (parsed.done) {
            onDone?.(parsed.tokensUsed);
            return parsed.tokensUsed;
          }
          onChunk?.(parsed.chunk, parsed.tokensUsed);
        } catch (e) {
          if (e.message === "Unexpected end of JSON input") continue;
          throw e;
        }
      }
    }
  }
}

const api = new ApiClient(`${API_URL}/api`);

export { api, ApiClient };
