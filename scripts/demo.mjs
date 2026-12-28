/** Shows the widget in the finished build: the page where one is put together, and a made-up website that uses it. */
import { serve } from './serve.mjs';

await serve('dist', 4191);
await serve('demo', 4192);
console.log('Put a widget together:  http://localhost:4191/widget/builder');
// Another name for this computer, so that browsers treat the two as different websites, as they are in real life.
console.log('A website that uses it: http://127.0.0.1:4192');
