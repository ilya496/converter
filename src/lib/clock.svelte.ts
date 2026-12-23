/** One shared timer for elapsed and remaining times; it only ticks while something is running. */
class Clock {
  now = $state(performance.now());
  #users = 0;
  #timer = 0;
  use() {
    if (!this.#users++) this.#timer = window.setInterval(() => (this.now = performance.now()), 500);
    return () => {
      if (!--this.#users) clearInterval(this.#timer);
    };
  }
}
export const clock = new Clock();
