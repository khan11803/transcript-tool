class TranscriptCache {
  constructor({ maxEntries, maxBytes, ttlMs }) {
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new TypeError('maxEntries must be a positive integer.');
    }
    if (!Number.isInteger(maxBytes) || maxBytes < 1) {
      throw new TypeError('maxBytes must be a positive integer.');
    }
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new TypeError('ttlMs must be a positive number.');
    }

    this.maxEntries = maxEntries;
    this.maxBytes = maxBytes;
    this.ttlMs = ttlMs;
    this.entries = new Map();
    this.currentBytes = 0;
  }

  delete(key) {
    const entry = this.entries.get(key);
    if (!entry) {
      return false;
    }

    this.entries.delete(key);
    this.currentBytes -= entry.size;
    return true;
  }

  get(key, now = Date.now()) {
    const entry = this.entries.get(key);
    if (!entry) {
      return undefined;
    }
    if (now - entry.createdAt >= this.ttlMs) {
      this.delete(key);
      return undefined;
    }

    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key, value, now = Date.now()) {
    this.delete(key);
    const size = Buffer.byteLength(JSON.stringify(value), 'utf8');
    if (size > this.maxBytes) {
      return;
    }

    this.entries.set(key, { value, createdAt: now, size });
    this.currentBytes += size;

    while (this.entries.size > this.maxEntries || this.currentBytes > this.maxBytes) {
      this.delete(this.entries.keys().next().value);
    }
  }
}

module.exports = TranscriptCache;
