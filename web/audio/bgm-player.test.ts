import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Aiz1BgmPlayer } from './bgm-player.ts';

test('Aiz1BgmPlayer: exposes sfx_Jump, sfx_Skid, sfx_Release and all gameplay SFX safely without AudioContext', () => {
  const dummyBank = new Uint8Array(0x8000);
  const player = new Aiz1BgmPlayer(dummyBank);
  player.start();

  assert.equal(typeof player.sfx_Jump, 'function');
  assert.equal(typeof player.sfx_Skid, 'function');
  assert.equal(typeof player.sfx_Release, 'function');

  // Calling SFX methods when AudioContext is unavailable must be a clean no-op
  player.sfx_Jump();
  player.sfx_Skid();
  player.sfx_Release();
  player.playRingSfx();
  player.playSpinDashSfx(0x0400);
  player.playSpringSfx();
  player.playPopSfx();
  player.playHurtSfx();
  player.playRingLossSfx();
  player.playDeathSfx();
  player.playSplashSfx();
  player.playAirDingSfx();
  player.playDrownSfx();
  player.playBreatheSfx();
  player.playFireDashSfx();
  player.playLightningJumpSfx();
  player.playBubbleBounceSfx();
  player.playInstaShieldSfx();
  player.playExtraLifeJingle();
  player.stop();
});
