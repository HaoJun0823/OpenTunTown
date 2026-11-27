/**
 * 游戏时钟计数器，依据 clock_tick @0x16C51–0x16CBC。
 * 一次 tick 为一个百分秒计数；实际 DOS 定时器注册频率仍待核对。
 */
export interface ClockState {
  hours: number;
  minutes: number;
  seconds: number;
  centiseconds: number;
}

export function tickClock(clock: Readonly<ClockState>): ClockState {
  const limits = [
    [clock.hours, 99], [clock.minutes, 59], [clock.seconds, 59], [clock.centiseconds, 99],
  ];
  for (const [value, max] of limits) {
    if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError('Invalid game clock');
  }
  // 99:59:59.99 饱和，不回卷。
  if (clock.hours === 99 && clock.minutes === 59 && clock.seconds === 59 && clock.centiseconds === 99) {
    return { ...clock };
  }
  let { hours, minutes, seconds, centiseconds } = clock;
  centiseconds++;
  if (centiseconds === 100) {
    centiseconds = 0;
    seconds++;
    if (seconds === 60) {
      seconds = 0;
      minutes++;
      if (minutes === 60) {
        minutes = 0;
        hours++;
      }
    }
  }
  return { hours, minutes, seconds, centiseconds };
}
