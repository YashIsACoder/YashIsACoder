// Old links: the homepage used to hold every project (#p/ecm, #stage-bond).
const old = location.hash.match(/^#(?:p\/|)([\w-]+)$/);
if (old && document.body.dataset.old) {
  const to = JSON.parse(document.body.dataset.old)[old[1]];
  if (to) location.replace(`projects/#${to}`);
}
