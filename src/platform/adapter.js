/**
 * 平台适配层（Web / 微信小游戏统一接口）
 * 严格遵循《像素塔防总纲 v2》：
 * - 广告 ID 为空时，isAdAvailable() 返回 false，所有广告入口全部隐藏
 * - 只认完整看完回调发奖；中途关闭 / 加载失败 / 超时绝不发奖、绝不软锁
 */
export function createPlatformAdapter(options = {}) {
  const adUnitIds = {
    doubleStar: options.doubleStarAdId || "",
    revive: options.reviveAdId || "",
  };

  const mockAdHandler = typeof options.mockAdHandler === "function" ? options.mockAdHandler : null;

  function isAdAvailable(slot) {
    return Boolean(adUnitIds[slot]);
  }

  /**
   * 播放激励视频广告占位接口
   * @returns {Promise<{ rewarded: boolean, reason: string }>}
   */
  async function showRewardedAd(slot) {
    if (!isAdAvailable(slot)) {
      return { rewarded: false, reason: "ad_disabled_empty_id" };
    }
    if (mockAdHandler) {
      try {
        const res = await mockAdHandler(slot);
        return {
          rewarded: Boolean(res && res.rewarded === true),
          reason: (res && res.reason) || (res && res.rewarded ? "completed" : "cancelled"),
        };
      } catch {
        return { rewarded: false, reason: "ad_error" };
      }
    }
    // 未接入真实微信 SDK 时默认不发奖、不卡死
    return { rewarded: false, reason: "sdk_not_attached" };
  }

  function getSafeAreaTop() {
    return Number(options.safeAreaTop) || 0;
  }

  return {
    adUnitIds,
    isAdAvailable,
    showRewardedAd,
    getSafeAreaTop,
  };
}
