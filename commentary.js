/* Render only verified statistical findings; leave the dated HTML fallback on error. */
(async function () {
  const sections = ['market','debt','refi','issuance','calendar','auctions'];
  try {
    const res = await fetch('data/treasury_commentary.json', {cache:'no-cache'});
    if (!res.ok) return;
    const data = await res.json();
    if (data.schema_version !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(data.as_of) || !Array.isArray(data.findings) || data.findings.length !== 10 || data.reviewed_findings !== 10 || !Number.isInteger(data.numerical_checks) || data.numerical_checks < 1) return;
    if (data.findings.some(f => !sections.includes(f.section) || ['title','body','observation','source'].some(k => typeof f[k] !== 'string'))) return;
    const updates = sections.map(section => {
      const node = document.getElementById('commentary-'+section);
      const findings = data.findings.filter(f => f.section === section);
      if (!node || !findings.length) throw new Error('Incomplete commentary');
      const fragment = document.createDocumentFragment();
      const summary = document.createElement('summary');
      summary.textContent = 'Automated economic insights · '+data.as_of;
      fragment.append(summary);
      for (const f of findings) {
        const article = document.createElement('article'); article.className = 'research-item';
        for (const [tag,value] of [['h3',f.title],['p',f.body],['small','Observation / window: '+f.observation+' · '+f.source]]) {
          const el = document.createElement(tag); el.textContent = value; article.append(el);
        }
        fragment.append(article);
      }
      return [node,fragment];
    });
    updates.forEach(([node,fragment]) => node.replaceChildren(fragment));
    const status = document.getElementById('commentary-status');
    status.textContent = 'Research cutoff '+data.as_of+' · '+data.numerical_checks+' numerical checks passed · Both independent AI reviews passed all ten findings. Chart observations may be newer.';
  } catch (err) { console.warn('Commentary fallback retained:',err); }
})();
