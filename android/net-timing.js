// 两端共用的网络采样与缓冲策略，时间单位为毫秒。
const NetTiming = {
  sample(net) {
    const h = (net.rttHist || []).slice().sort((a,b) => a-b);
    const rtt = h.length ? h[Math.floor(h.length / 2)] : net.rtt || 0;
    const jitter = h.length >= 3 ? h[h.length-2] - h[1] : net.rttJit || 0;
    return {rtt, jitter: Math.min(50, jitter)};
  },
  delay(net) {
    const s = this.sample(net);
    const rtt = Math.max(s.rtt, net.peerRtt || 0) || 100;
    const jitter = Math.max(8, s.jitter, Math.min(50, net.peerJit || 0));
    return Math.max(2, Math.min(18, Math.ceil((rtt / 2 + jitter + 4) * .06)));
  },
  expired(net, now) {
    // 定时器曾被系统挂起。只给本次恢复一个宽限期，避免慢定时器无限续期。
    if (now - net.lastRx <= 15000) {
      net.resumeUntil = 0;
      return false;
    }
    if (!net.resumeUntil && now - net.beatT >= 4000) net.resumeUntil = now + 4000;
    return now >= (net.resumeUntil || 0);
  }
};
