/**
 * Slow work of a page in a Web Worker, so the page never freezes. A new job stops the running one. While a
 * job runs, the busy line of the page's banner (#busy) names it and the plots keep the last result, faded.
 */

/**
 * A background runner for one page.
 *
 * @param {URL} url  the worker module: it answers each job with one or more results, or with { error }
 * @param {(msg: object) => void} done  called with each result as it arrives
 * @returns {(job: object, tasks: string[]) => void}
 *   run(job, tasks): post job to the worker; tasks names each result still to come, for the busy line
 */
export function background(url, done) {
  const busy = document.getElementById('busy'), centre = document.querySelector('.wb-center');
  let worker = null, tasks = [];   // tasks: what the running job still has to deliver
  const show = text => { busy.textContent = text; centre.classList.toggle('stale', tasks.length > 0); };
  const fail = msg => { tasks = []; show(`the run failed: ${msg}`); };

  function start() {
    worker = new Worker(url, { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.error) { fail(data.error); return; }
      tasks.shift();
      show(tasks[0] ?? 'all done');
      done(data);
    };
    worker.onerror = e => { e.preventDefault(); worker.terminate(); worker = null; fail(e.message || 'the worker stopped'); };
  }

  return (job, next) => {
    // a running job cannot be interrupted, only stopped with its worker
    if (tasks.length && worker) { worker.terminate(); worker = null; }
    if (!worker) start();
    tasks = [...next];
    show(tasks[0]);
    worker.postMessage(job);
  };
}
