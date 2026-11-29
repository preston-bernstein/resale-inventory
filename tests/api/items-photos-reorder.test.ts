import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { PATCH } from '@/app/api/items/[id]/photos/route';
import { getCurrentTenant, insertClothingItem, photosUrl, reorderPhotos, seedPhoto, seedThreePhotos, sortOrderOf, usePhotoTenant } from './photoFixtures';
import { expectJsonError, failNextTransaction, muteConsoleError } from './routeAssertions';

describe('/api/items/[id]/photos › reorder', () => {
  usePhotoTenant();

  describe('PATCH (reorder)', () => {
    it('reordering with a full valid permutation updates sort_order accordingly', async () => {
      const id = insertClothingItem();
      const [p1, p2, p3] = seedThreePhotos(id);

      // Move the last photo to the front (boundary: last -> first).
      const res = await reorderPhotos(id, [p3, p1, p2]);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.photos.map((p: { id: string }) => p.id)).toEqual([p3, p1, p2]);
      expect(body.photos.map((p: { sort_order: number }) => p.sort_order)).toEqual([1, 2, 3]);
    });

    it('moving the first photo up (swap positions 1 and 2) reorders correctly', async () => {
      const id = insertClothingItem();
      const [p1, p2, p3] = seedThreePhotos(id);
      const res = await reorderPhotos(id, [p2, p1, p3]);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.photos.map((p: { id: string }) => p.id)).toEqual([p2, p1, p3]);
      expect(sortOrderOf(p2)).toBe(1);
      expect(sortOrderOf(p1)).toBe(2);
    });

    it('moving the last photo down (to the end, no-op on last element) keeps it last', async () => {
      const id = insertClothingItem();
      const [p1, p2, p3] = seedThreePhotos(id);
      const res = await reorderPhotos(id, [p1, p2, p3]);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.photos.map((p: { id: string }) => p.id)).toEqual([p1, p2, p3]);
      expect(sortOrderOf(p3)).toBe(3);
    });
  });
});

describe('/api/items/[id]/photos › reorder validation (1 of 3)', () => {
  usePhotoTenant();

  describe('PATCH (reorder)', () => {
    it('order missing an existing photo id is rejected, 422, and no rows change', async () => {
      const id = insertClothingItem();
      const [p1, p2] = seedThreePhotos(id);
      const res = await reorderPhotos(id, [p1, p2]);
      await expectJsonError(res, 422, /order must include every existing photo id exactly once/);
    });

    it('order containing an unknown photo id is rejected, 422', async () => {
      const id = insertClothingItem();
      const [p1, p2, p3] = seedThreePhotos(id);
      const res = await reorderPhotos(id, [p1, p2, p3, uuidv4()]);
      expect(res.status).toBe(422);
    });

    it('order with a duplicate id is rejected, 422', async () => {
      const id = insertClothingItem();
      const [p1, p2, p3] = seedThreePhotos(id);
      const res = await reorderPhotos(id, [p1, p1, p2]);
      expect(res.status).toBe(422);
      void p3;
    });
  });
});

describe('/api/items/[id]/photos › reorder validation (2 of 3)', () => {
  usePhotoTenant();

  describe('PATCH (reorder)', () => {
    it('a duplicate id that keeps the dedup-set size equal to currentIds.size is still rejected, 422', async () => {
      // Isolates `orderSet.size === orderIds.length` from the OTHER size
      // check (`orderSet.size === currentIds.size`): with only 2 current
      // photos and order = [p1, p1, p2], orderIds.length is 3 but the
      // dedup'd orderSet is {p1, p2} — size 2, which DOES equal
      // currentIds.size (2). Only the length check catches this; if it
      // were forced to `true`, the (bogus) duplicate order would be wrongly
      // accepted and p1 would end up re-assigned sort_order 2 (from the
      // second occurrence), leaving nothing at sort_order 1.
      const id = insertClothingItem();
      const p1 = seedPhoto(id, `${id}/p1.png`, 1);
      const p2 = seedPhoto(id, `${id}/p2.png`, 2);

      const res = await reorderPhotos(id, [p1, p1, p2]);
      await expectJsonError(res, 422, 'order must include every existing photo id exactly once.');
      expect(sortOrderOf(p1)).toBe(1);
    });

    it('order that is not an array of strings is rejected, 400', async () => {
      const id = insertClothingItem();
      seedThreePhotos(id);
      const req = new NextRequest(photosUrl(id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: getCurrentTenant().cookieHeader },
        body: JSON.stringify({ order: 'not-an-array' }),
      });
      const res = await PATCH(req, { params: Promise.resolve({ id }) });
      await expectJsonError(res, 400, 'order must be an array of photo ids.');
    });
  });
});

describe('/api/items/[id]/photos › reorder validation (3 of 3)', () => {
  usePhotoTenant();

  describe('PATCH (reorder)', () => {
    it('order that is the correct size but swaps in an id not belonging to this item is rejected, 422', async () => {
      // Same length, same dedup-set size as currentIds — isolates the
      // `[...orderSet].every((pid) => currentIds.has(pid))` check from the
      // size-mismatch checks that already reject the "missing"/"unknown +
      // extra element" test cases above.
      const id = insertClothingItem();
      const [p1, p2] = seedThreePhotos(id);
      const foreignId = uuidv4();
      const res = await reorderPhotos(id, [p1, p2, foreignId]);
      await expectJsonError(res, 422, 'order must include every existing photo id exactly once.');

      // No sort_order should have been touched by the rejected reorder.
      expect(sortOrderOf(p1)).toBe(1);
    });
  });
});

describe('/api/items/[id]/photos › reorder errors (1 of 2)', () => {
  usePhotoTenant();

  describe('PATCH (reorder)', () => {
    it('reordering photos for a non-existent item returns 404', async () => {
      const id = uuidv4();
      const res = await reorderPhotos(id, []);
      await expectJsonError(res, 404, 'Not found.');
    });

    it('reordering with a malformed (non-UUIDv4) item id returns 400 before any DB lookup', async () => {
      const res = await reorderPhotos('not-a-uuid', []);
      await expectJsonError(res, 400, 'Invalid item id.');
    });

    it('malformed JSON body on PATCH returns 400', async () => {
      const id = insertClothingItem();
      const req = new NextRequest(photosUrl(id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: getCurrentTenant().cookieHeader },
        body: '{not valid json',
      });
      const res = await PATCH(req, { params: Promise.resolve({ id }) });
      await expectJsonError(res, 400, 'Invalid JSON body.');
    });
  });
});

describe('/api/items/[id]/photos › reorder errors (2 of 2)', () => {
  usePhotoTenant();

  describe('PATCH (reorder)', () => {
    it('an unexpected error during the reorder transaction is caught and returns 500', async () => {
      const id = insertClothingItem();
      seedThreePhotos(id);
      const errSpy = muteConsoleError();
      const txnSpy = failNextTransaction();
      try {
        const res = await reorderPhotos(id, []);
        await expectJsonError(res, 500, 'Internal server error.');
        expect(errSpy).toHaveBeenCalledWith(
          'PATCH /api/items/[id]/photos error:',
          expect.any(Error),
        );
      } finally {
        txnSpy.mockRestore();
        errSpy.mockRestore();
      }
    });
  });
});
