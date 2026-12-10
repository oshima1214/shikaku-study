import { describe, expect, it } from 'vitest';
import { findPet, motionFrames, PETS } from './pets';

describe('PETS', () => {
  it('猫6匹', () => {
    expect(PETS.map((p) => p.id)).toEqual(['cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-5', 'cat-6']);
    expect(PETS[0]).toEqual({ id: 'cat-1', name: '猫1', walk: '/pets/cat-1/walk.png', sleep: '/pets/cat-1/sleep.png', frames: 8, frameSize: 50 });
  });
  it('findPet は知らない id なら猫1', () => {
    expect(findPet('cat-3').name).toBe('猫3');
    expect(findPet('dog-9').id).toBe('cat-1');
  });
  it('motionFrames', () => {
    expect(motionFrames('two', 8)).toEqual([0, 4]);
    expect(motionFrames('smooth', 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(motionFrames('x', 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});
