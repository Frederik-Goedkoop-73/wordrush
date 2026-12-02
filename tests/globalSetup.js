// Runs once before Jest starts its workers. Pinning the time zone makes
// local-time tests (quest resets, DST) reproducible on any machine or CI.
module.exports = async () => {
  process.env.TZ = 'Europe/Brussels';
};
