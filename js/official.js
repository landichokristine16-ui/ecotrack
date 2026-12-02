async function loadReports() {
  const [reports, zones, app] = await Promise.all([
    allReports(),
    zonesList(),
    appSettings(),
  ]);

  const escH = +app.escalation_hours || 24;

  const rows = reports.filter(
    (r) =>
      (!repFilter.status || r.status === repFilter.status) &&
      (!repFilter.zone || r.zone_id === repFilter.zone),
  );

  const timeCell = (r) =>
    r.resolved_at
      ? "Resolved in " + fmtHours(hoursBetween(r.created_at, r.resolved_at))
      : ["rejected"].includes(r.status)
        ? "—"
        : fmtHours(hoursBetween(r.created_at, new Date())) +
          (r.verified_at && hoursBetween(r.verified_at, new Date()) > escH
            ? ' <span class="pill overdue">overdue</span>'
            : "");

  $("#view-reports").innerHTML =
    `<h1>Missed-pickup reports</h1><div class="card"><div class="filters">
    <select id="fs"><option value="">All statuses</option>${Object.entries(
      STATUS,
    )
      .map(
        ([k, v]) =>
          `<option value="${k}" ${repFilter.status === k ? "selected" : ""}>${v}</option>`,
      )
      .join("")}</select>
    <select id="fz"><option value="">All puroks</option>${zones.map((z) => `<option value="${z.id}" ${repFilter.zone === z.id ? "selected" : ""}>${esc(z.zone_name)}</option>`).join("")}</select>
    <button class="btn s" id="reportBtn" type="button">Print report</button></div>
    <div class="sc"><table><tr><th>No.</th><th>Title</th><th>Purok</th><th>Resident</th><th>Submitted</th><th>Status</th><th>Time open / to resolve</th><th></th></tr>
    ${rows.map((r) => `<tr><td>${esc(r.report_no)}</td><td>${esc(r.title)}</td><td>${esc(r.collection_zones?.zone_name)}</td><td>${esc(r.profiles?.full_name)}</td><td>${fmtDateTime(r.created_at)}</td><td>${badge(r.status)}</td><td>${timeCell(r)}</td><td><button class="btn s" data-r="${r.id}">Open</button></td></tr>`).join("") || '<tr><td colspan="8" class="muted">No reports match.</td></tr>'}</table></div></div>`;

  $("#fs").onchange = (e) => {
    repFilter.status = e.target.value;
    loadReports();
  };

  $("#fz").onchange = (e) => {
    repFilter.zone = e.target.value;
    loadReports();
  };

  // PRINT REPORT BUTTON
  $("#reportBtn").onclick = () => {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert("Please allow pop-ups to print the report.");
      return;
    }

    const printEsc = (value) =>
      String(value ?? "—").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]);

    const printRows = rows.map((r) => {
      const elapsed = r.resolved_at
        ? "Resolved in " + fmtHours(hoursBetween(r.created_at, r.resolved_at))
        : ["rejected"].includes(r.status)
          ? "—"
          : fmtHours(hoursBetween(r.created_at, new Date()));

      return `<tr>
        <td>${printEsc(r.report_no)}</td>
        <td>${printEsc(r.title)}</td>
        <td>${printEsc(r.collection_zones?.zone_name)}</td>
        <td>${printEsc(r.profiles?.full_name)}</td>
        <td>${printEsc(fmtDateTime(r.created_at))}</td>
        <td>${printEsc(STATUS[r.status] || r.status)}</td>
        <td>${printEsc(elapsed)}</td>
      </tr>`;
    }).join("");

    printWindow.onload = () => printWindow.print();

    printWindow.document.write(`<!DOCTYPE html>
      <html>
      <head>
        <title>Missed-pickup reports</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 24px;
            color: #222;
          }

          h1 {
            margin-bottom: 6px;
          }

          p {
            color: #555;
            margin-top: 0;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }

          th, td {
            border: 1px solid #ccc;
            padding: 8px;
            text-align: left;
            font-size: 12px;
          }

          th {
            background: #f1f1f1;
          }

          @media print {
            body {
              padding: 0;
            }
          }
        </style>
      </head>

      <body>
        <h1>Missed-pickup reports</h1>

        <p>
          Generated:
          ${printEsc(fmtDateTime(new Date().toISOString()))}
        </p>

        <p>
          Status filter:
          ${printEsc(repFilter.status ? STATUS[repFilter.status] || repFilter.status : "All statuses")}
          |
          Purok filter:
          ${printEsc(repFilter.zone ? zones.find((z) => z.id === repFilter.zone)?.zone_name || "Selected purok" : "All puroks")}
        </p>

        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Title</th>
              <th>Purok</th>
              <th>Resident</th>
              <th>Submitted</th>
              <th>Status</th>
              <th>Time open / to resolve</th>
            </tr>
          </thead>

          <tbody>
            ${printRows || '<tr><td colspan="7">No reports match the selected filters.</td></tr>'}
          </tbody>
        </table>
      </body>
      </html>`);

    printWindow.document.close();
    printWindow.focus();
  };

  $$("#view-reports [data-r]").forEach(
    (b) =>
      (b.onclick = () =>
        reportDialog(reports.find((r) => r.id === b.dataset.r))),
  );
}
  
