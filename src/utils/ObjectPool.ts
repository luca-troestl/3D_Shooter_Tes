import { Poolable } from '../types';

export class ObjectPool<T extends Poolable> {
  private pool: T[] = [];
  private factory: () => T;
  private maxSize: number;

  constructor(factory: () => T, initialSize: number = 10, maxSize: number = 100) {
    this.factory = factory;
    this.maxSize = maxSize;

    // Pre-populate pool
    for (let i = 0; i < initialSize; i++) {
      const obj = this.factory();
      obj.active = false;
      this.pool.push(obj);
    }
  }

  acquire(): T | null {
    // Find inactive object
    for (const obj of this.pool) {
      if (!obj.active) {
        obj.active = true;
        obj.reset();
        return obj;
      }
    }

    // Create new if under limit
    if (this.pool.length < this.maxSize) {
      const obj = this.factory();
      obj.active = true;
      this.pool.push(obj);
      return obj;
    }

    return null;
  }

  release(obj: T): void {
    obj.active = false;
  }

  releaseAll(): void {
    for (const obj of this.pool) {
      obj.active = false;
    }
  }

  getActive(): T[] {
    return this.pool.filter(obj => obj.active);
  }

  getActiveCount(): number {
    return this.pool.filter(obj => obj.active).length;
  }

  forEach(callback: (obj: T) => void): void {
    for (const obj of this.pool) {
      if (obj.active) {
        callback(obj);
      }
    }
  }

  destroy(): void {
    this.pool = [];
  }
}

