$(document).ready(function () {
  const GOOGLE_CLIENT_ID =
    "622873108980-99tl9c5jchblkv4u76fcme19fkpt7jqp.apps.googleusercontent.com";

  const GOOGLE_DOC_ID =
    "1KHKbv7KbC7oJO90zfOoTkTdOKl1if0nfkIpcTV_o7l4";

  const GOOGLE_SCOPES =
    "https://www.googleapis.com/auth/documents " +
    "https://www.googleapis.com/auth/userinfo.profile " +
    "https://www.googleapis.com/auth/userinfo.email";

  let googleTokenClient = null;
  let googleAccessToken = null;
  let googleUser = null;
  let currentReport = null;
  let isSending = false;

  /* ------------------------------------ File upload ------------------------------------ */

  $("#fileInput").on("change", function (e) {
    const file = e.target.files[0];

    resetGoogleAuthentication();

    currentReport = null;

    $("#google-section").addClass("hidden");
    $("#google-user").addClass("hidden");
    $("#googleSignIn").removeClass("hidden");
    $("#sendToGoogleDocs").addClass("hidden");

    if (!file) {
      $("#fileLabel").text("Choose HTML File");
      $("#result-section").addClass("hidden");
      $("#copyHtml").addClass("hidden");
      $("#copyText").addClass("hidden");
      $("#result").empty();
      return;
    }

    $("#fileLabel").text(file.name);

    const reader = new FileReader();

    reader.onload = function (event) {
      const html = event.target.result;

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      const $doc = $(doc);

      const employeeName = $doc
        .find("#employee_name")
        .first()
        .text()
        .trim();

      const output = [];

      $doc.find("table").each(function () {
        const $table = $(this);

        const headers = [];

        $table.find("thead th").each(function () {
          headers.push(
            $(this)
              .text()
              .trim()
              .replace(/\s+/g, " ")
              .toLowerCase(),
          );
        });

        if (!headers.length) {
          $table
            .find("tr")
            .first()
            .find("th,td")
            .each(function () {
              headers.push(
                $(this)
                  .text()
                  .trim()
                  .replace(/\s+/g, " ")
                  .toLowerCase(),
              );
            });
        }

        const ticketIndex = findHeaderIndex(headers, "ticket id");
        const descriptionIndex = findHeaderIndex(headers, "description");
        const taskDetailsIndex = findHeaderIndex(headers, "task details");

        if (
          ticketIndex === -1 ||
          descriptionIndex === -1 ||
          taskDetailsIndex === -1
        ) {
          return;
        }

        $table.find("tbody tr").each(function () {
          const $row = $(this);
          const $cells = $row.children("td");

          if (!$cells.length) {
            return;
          }

          if (
            ticketIndex >= $cells.length ||
            descriptionIndex >= $cells.length ||
            taskDetailsIndex >= $cells.length
          ) {
            return;
          }

          const $ticketCell = $cells.eq(ticketIndex).clone();

          const ticketStatus = $ticketCell
            .find("b")
            .first()
            .text()
            .trim();

          $ticketCell.find("b").remove();
          $ticketCell.find("br").remove();

          const ticketId = cleanText($ticketCell.text());

          const description = cleanText(
            $cells.eq(descriptionIndex).text(),
          );

          const $taskDetailsCell = $cells.eq(taskDetailsIndex).clone();

          const detailsText = cleanText($taskDetailsCell.text());

          const client = extractDetail(detailsText, "Client");
          const serviceType = extractDetail(
            detailsText,
            "Service Type",
          );
          const taskName = extractDetail(detailsText, "Task Name");

          const estimatedTime = extractTime(
            detailsText,
            "Estimated Time",
          );

          const actualTime = extractTime(
            detailsText,
            "Actual Time",
          );

          const detailStatus = extractDetail(
            detailsText,
            "Status",
          );

          const status =
            detailStatus || ticketStatus || "Done";

          const $toggle = $row
            .find(
              'input[type="checkbox"][data-on="Today Task"]',
            )
            .first();

          let category = "adhoc";

          if ($toggle.length) {
            category = $toggle.is(":checked")
              ? "today"
              : "adhoc";
          } else {
            const rowText = cleanText($row.text());

            if (/Today\s*Task/i.test(rowText)) {
              category = "today";
            }
          }

          const taskDetails = [];

          if (client) {
            taskDetails.push("Client : " + client);
          }

          if (serviceType) {
            taskDetails.push(
              "Service Type : " + serviceType,
            );
          }

          if (taskName) {
            taskDetails.push("Task Name : " + taskName);
          }

          if (ticketId || description) {
            output.push({
              ticketId: ticketId,
              description: description,
              taskDetails: taskDetails,
              estimatedTime: estimatedTime,
              actualTime: actualTime,
              status: status,
              category: category,
            });
          }
        });
      });

      const todayTasks = output.filter(function (task) {
        return task.category === "today";
      });

      const adhocTasks = output.filter(function (task) {
        return task.category === "adhoc";
      });

      const totalActualTime = calculateTaskTime(
        output,
        "actualTime",
      );

      const totalEstimatedTime = calculateTaskTime(
        output,
        "estimatedTime",
      );

      const todayTotalTime = calculateTaskTime(
        todayTasks,
        "actualTime",
      );

      const adhocActualTime = calculateTaskTime(
        adhocTasks,
        "actualTime",
      );

      const adhocEstimatedTime = calculateTaskTime(
        adhocTasks,
        "estimatedTime",
      );

      currentReport = {
        employeeName: employeeName,
        tasks: output,
        todayTasks: todayTasks,
        adhocTasks: adhocTasks,

        totalTask: output.length,

        todayTotalTime: todayTotalTime,

        totalActualTime: totalActualTime,
        totalEstimatedTime: totalEstimatedTime,

        adhocSummary: {
          totalTask: adhocTasks.length,
          estimatedTime: adhocEstimatedTime,
          actualTime: adhocActualTime,
        },
      };

      generateOutput(
        output,
        employeeName,
        totalEstimatedTime,
        totalActualTime,
      );
    };

    reader.readAsText(file);
  });
  
    /* ------------------------------------ Drag and Drop ------------------------------------ */

  const $fileDropZone = $("#fileDropZone");

  $fileDropZone.on("dragenter dragover", function (e) {
    e.preventDefault();
    e.stopPropagation();

    $fileDropZone.addClass("drag-over");
  });

  $fileDropZone.on("dragleave", function (e) {
    e.preventDefault();
    e.stopPropagation();

    if (e.target === $fileDropZone[0]) {
      $fileDropZone.removeClass("drag-over");
    }
  });

  $fileDropZone.on("drop", function (e) {
    e.preventDefault();
    e.stopPropagation();

    $fileDropZone.removeClass("drag-over");

    const files = e.originalEvent.dataTransfer.files;

    if (!files || !files.length) {
      return;
    }

    const file = files[0];

    if (!/\.html?$/i.test(file.name)) {
      showToast("Please drop an HTML file.");
      return;
    }

    const dataTransfer = new DataTransfer();

    dataTransfer.items.add(file);

    $("#fileInput")[0].files = dataTransfer.files;

    $("#fileInput").trigger("change");
  });

  $fileDropZone.on("click", function (e) {
    if (
      $(e.target).is("label") ||
      $(e.target).closest("label").length
    ) {
      return;
    }

    $("#fileInput").trigger("click");
  });

  /* ------------------------------------ Find header index ------------------------------------ */

  function findHeaderIndex(headers, name) {
    name = name.toLowerCase();

    return headers.findIndex(function (header) {
      return header === name;
    });
  }

  /* ------------------------------------ Clean text ------------------------------------ */

  function cleanText(text) {
    return String(text || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ------------------------------------ Extract labelled value ------------------------------------ */

  function extractDetail(text, label) {
    const regex = new RegExp(
      label +
        "\\s*:\\s*(.*?)(?=\\s+(?:Client|Service Type|Task Name|Estimated Time|Actual Time|Status)\\s*:|$)",
      "i",
    );

    const match = text.match(regex);

    return match ? cleanText(match[1]) : "";
  }

  /* ------------------------------------ Extract time ------------------------------------ */

  function extractTime(text, label) {
    const regex = new RegExp(
      label +
        "\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*(?:min|mins|minutes)?",
      "i",
    );

    const match = text.match(regex);

    return match ? match[1] : "";
  }

  /* ------------------------------------ Generate extracted result ------------------------------------ */

  function generateOutput(
    tasks,
    employeeName,
    totalEstimatedTime,
    totalActualTime,
  ) {
    if (!tasks.length) {
      $("#result-section").removeClass("hidden");

      $("#result").html(
        '<div class="no-result">' +
          '<i class="fa fa-exclamation-circle"></i> ' +
          "No matching tasks found." +
          "</div>",
      );

      $("#copyHtml").addClass("hidden");
      $("#copyText").addClass("hidden");
      $("#google-section").addClass("hidden");

      return;
    }

    let html = "";

    html += '<div class="table-wrapper table-responsive">';
    html += '<table class="table table-hover table-striped table-bordered">';

    html += "<thead>";
    html += "<tr>";
    html += "<th>Ticket ID</th>";
    html += "<th>Description</th>";
    html += "<th>Task Details</th>";
    html += "</tr>";
    html += "</thead>";

    html += "<tbody>";

    tasks.forEach(function (task) {
      html += "<tr>";

      html += "<td>";
      html += escapeHtml(task.ticketId);
      html += "</td>";

      html += "<td>";
      html += escapeHtml(task.description);
      html += "</td>";

      html += "<td>";

      task.taskDetails.forEach(function (detail, index) {
        if (index > 0) {
          html += "<br>";
        }

        html += escapeHtml(detail);
      });

      if (task.estimatedTime !== "") {
        if (task.taskDetails.length) {
          html += "<br>";
        }

        html +=
          "<strong>Estimated Time:</strong> " +
          escapeHtml(task.estimatedTime) +
          " min";
      }

      if (task.actualTime !== "") {
        html +=
          "<br><strong>Actual Time:</strong> " +
          escapeHtml(task.actualTime) +
          " min";
      }

      if (task.status) {
        html +=
          "<br><strong>Status:</strong> " +
          escapeHtml(task.status);
      }

      html += "</td>";

      html += "</tr>";
    });

    html += "</tbody>";

    html += "</table>";
    html += "</div>";

    /* ------------------------------------ Summary ------------------------------------ */

    let summaryHtml = "";

    summaryHtml += '<div class="task-summary">';

    summaryHtml +=
      '<div class="summary-item">' +
      "<span>Employee Name</span>" +
      "<strong>" +
      escapeHtml(employeeName || "Not Available") +
      "</strong>" +
      "</div>";

    summaryHtml +=
      '<div class="summary-item">' +
      "<span>Total Tasks</span>" +
      "<strong>" +
      escapeHtml(String(tasks.length)) +
      "</strong>" +
      "</div>";

    summaryHtml +=
      '<div class="summary-item">' +
      "<span>Total Actual Time</span>" +
      "<strong>" +
      escapeHtml(String(totalActualTime)) +
      " min</strong>" +
      "</div>";

    summaryHtml += "</div>";

    $("#result-section").removeClass("hidden");

    $("#result").html(summaryHtml + html);

    const emailHtml = generateEmailHtml(
      employeeName,
      tasks,
    );

    const emailText = generateEmailText(
      employeeName,
      tasks,
    );

    $("#copyText")
      .removeClass("hidden")
      .off("click")
      .on("click", function () {
        copyRichTextToClipboard(
          emailHtml,
          emailText,
        );
      });

    $("#copyHtml")
      .removeClass("hidden")
      .off("click")
      .on("click", function () {
        copyRichTextToClipboard(
          html,
          html,
        );
      });

    $("#google-section").removeClass("hidden");

    $("#googleStatus").text(
      "Sign in with your Google account to submit this report.",
    );
  }

  /* ------------------------------------ Generate copied HTML ------------------------------------ */

  function generateEmailHtml(employeeName, tasks) {
  let html = "";

  const totalTasks = tasks.length;
  const totalActualTime = calculateTaskTime(
    tasks,
    "actualTime",
  );

  html +=
    '<div style="' +
    "font-family:Arial,Helvetica,sans-serif;" +
    "font-size:14px;" +
    "line-height:1.6;" +
    "color:#1f2937;" +
    '">';

  html +=
    "<p><strong>" +
    escapeHtml(employeeName || "").toUpperCase() +
    "'s Task</strong></p>";

  html += generateCopiedTaskGroupHtml(tasks);

  html +=
    "<p style=\"margin-top:12px;\"><strong>Total Tasks:</strong> " +
    totalTasks +
    "</p>";

  html +=
    "<p><strong>Total Actual Time:</strong> " +
    totalActualTime +
    " min</p>";

  html += "</div>";

  return html;
}

  /* ------------------------------------ Generate copied task HTML ------------------------------------ */

  function generateCopiedTaskGroupHtml(tasks) {
    let html = "";

    tasks.forEach(function (task, index) {
      html +=
        '<div style="margin-left:16px;margin-bottom:8px;">';

      html +=
        "<strong>" +
        (index + 1) +
        "- " +
        escapeHtml(task.ticketId) +
        ":</strong> ";

      html += escapeHtml(task.description);

      html +=
        " - <strong>Time:</strong> " +
        escapeHtml(task.actualTime || "0") +
        "min, ";

      html +=
        "<strong>Status:</strong> " +
        escapeHtml(task.status || "Done") +
        ".";

      html += "</div>";
    });

    return html;
  }

  /* ------------------------------------ Generate copied plain text ------------------------------------ */

 function generateEmailText(employeeName, tasks) {
  let text = "";

  const totalTasks = tasks.length;
  const totalActualTime = calculateTaskTime(
    tasks,
    "actualTime",
  );

  text +=
    (employeeName || "").toUpperCase() +
    "'s Task\n\n";

  text += generateCopiedTaskGroupText(tasks);

  text +=
    "Total Tasks: " +
    totalTasks +
    "\n\n";

  text +=
    "Total Actual Time: " +
    totalActualTime +
    " min";

  return text.trim();
}

  /* ------------------------------------ Generate copied task text ------------------------------------ */

 function generateCopiedTaskGroupText(tasks) {
  let text = "";

  tasks.forEach(function (task, index) {
    text +=
      index + 1 +
      "- " +
      task.ticketId +
      ": ";

    text += task.description;

    text +=
      " - Time: " +
      (task.actualTime || "0") +
      "min, Status: " +
      (task.status || "Done") +
      ".";

    text += "\n\n";
  });

  return text;
}

  /* ------------------------------------ Calculate time ------------------------------------ */

  function calculateTaskTime(tasks, field) {
    return tasks.reduce(function (total, task) {
      const time = parseFloat(task[field]);

      if (!isNaN(time)) {
        total += time;
      }

      return total;
    }, 0);
  }

  /* ------------------------------------ Google authorization ------------------------------------ */

  $("#googleSignIn").on("click", function () {
    startGoogleAuthorization();
  });

  function startGoogleAuthorization() {
    if (!currentReport) {
      showToast(
        "Please upload and extract a report first.",
      );

      return;
    }

    if (
      !window.google ||
      !google.accounts ||
      !google.accounts.oauth2
    ) {
      showGoogleError(
        "Google authentication could not be loaded. Please refresh the page and try again.",
      );

      return;
    }

    try {
      if (!googleTokenClient) {
        googleTokenClient =
          google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,

            scope: GOOGLE_SCOPES,

            callback: function (response) {
              handleGoogleAuthorizationResponse(
                response,
              );
            },

            error_callback: function (error) {
              console.error(
                "Google OAuth error:",
                error,
              );

              showGoogleError(
                "Google authorization failed. Please try again.",
              );

              resetGoogleButton();
            },
          });
      }

      $("#googleSignIn")
        .prop("disabled", true)
        .html(
          '<i class="fa fa-spinner fa-spin"></i> Connecting...',
        );

      googleTokenClient.requestAccessToken({
        prompt: "consent",
      });
    } catch (error) {
      console.error(
        "Google authorization initialization error:",
        error,
      );

      resetGoogleButton();

      showGoogleError(
        error.message ||
          "Unable to start Google authorization.",
      );
    }
  }

  /* ------------------------------------ Google authorization response ------------------------------------ */

  function handleGoogleAuthorizationResponse(response) {
    if (!response) {
      resetGoogleButton();

      showGoogleError(
        "No response received from Google.",
      );

      return;
    }

    if (response.error) {
      console.error(
        "Google authorization response:",
        response,
      );

      googleAccessToken = null;

      resetGoogleButton();

      showGoogleError(
        response.error_description ||
          response.error ||
          "Google authorization was cancelled or failed.",
      );

      return;
    }

    if (!response.access_token) {
      resetGoogleButton();

      showGoogleError(
        "Google did not return an access token.",
      );

      return;
    }

    googleAccessToken = response.access_token;

    getGoogleUser();
  }

  /* ------------------------------------ Get Google account information ------------------------------------ */

  async function getGoogleUser() {
    if (!googleAccessToken) {
      showGoogleError(
        "Google access token is missing.",
      );

      resetGoogleButton();

      return;
    }

    try {
      const response = await fetch(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        {
          method: "GET",

          headers: {
            Authorization:
              "Bearer " + googleAccessToken,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getGoogleApiError(data),
        );
      }

      googleUser = data;

      $("#googleUserName").text(
        data.name || "Google Account",
      );

      $("#googleUserEmail").text(
        data.email || "",
      );

      $("#google-user").removeClass("hidden");

      $("#googleSignIn").addClass("hidden");

      $("#sendToGoogleDocs").removeClass("hidden");

      $("#googleStatus")
        .text(
          "Google account connected. Your report is ready to send.",
        )
        .css("color", "");

      showToast(
        "Google account connected.",
      );
    } catch (error) {
      console.error(
        "Google user information error:",
        error,
      );

      googleAccessToken = null;
      googleUser = null;

      resetGoogleButton();

      showGoogleError(
        error.message ||
          "Unable to connect your Google account.",
      );
    }
  }

  /* ------------------------------------ Send to Google Docs ------------------------------------ */

  $("#sendToGoogleDocs").on("click", function () {
    sendToGoogleDocs();
  });

  async function sendToGoogleDocs() {
  if (!currentReport) {
    showToast("Please upload and extract a report first.");
    return;
  }

  if (!googleAccessToken) {
    showToast("Please sign in with Google first.");
    return;
  }

  try {
    $("#sendToGoogleDocs")
      .prop("disabled", true)
      .html(
        '<i class="fa fa-spinner fa-spin"></i> Sending...'
      );

    const documentData = await getGoogleDocument();

const endIndex =
  getGoogleDocumentEndIndex(documentData);

    const insertIndex =
      Math.max(1, endIndex - 1);

    const reportData = generateGoogleDocText();

const requests = [
  {
    insertText: {
      location: {
        index: insertIndex,
      },
      text: reportData.text,
    },
  },
  {
    updateTextStyle: {
      range: {
        startIndex: insertIndex,
        endIndex: insertIndex + reportData.text.length,
      },
      textStyle: {
        bold: false,
      },
      fields: "bold",
    },
  },
];

reportData.boldRanges.forEach(function (range) {
  requests.push({
    updateTextStyle: {
      range: {
        startIndex: insertIndex + range.start,
        endIndex: insertIndex + range.end,
      },
      textStyle: {
        bold: true,
      },
      fields: "bold",
    },
  });
});

reportData.boldRanges.forEach(function (range) {
  requests.push({
    updateTextStyle: {
      range: {
        startIndex: insertIndex + range.start,
        endIndex: insertIndex + range.end,
      },
      textStyle: {
        bold: true,
      },
      fields: "bold",
    },
  });
});

const response = await fetch(
  "https://docs.googleapis.com/v1/documents/" +
    GOOGLE_DOC_ID +
    ":batchUpdate",
  {
    method: "POST",
    headers: {
      Authorization:
        "Bearer " + googleAccessToken,
      "Content-Type":
        "application/json",
    },
    body: JSON.stringify({
      requests: requests,
    }),
  }
);

const data = await response.json();

if (!response.ok) {
  console.error(
    "Google Docs API error:",
    data
  );

  throw new Error(
    getGoogleApiError(data) ||
      "Failed to send report to Google Docs."
  );
}

    showToast(
      "Report successfully sent to Google Docs.",
    );
  } catch (error) {
    console.error(
      "Google Docs submission error:",
      error,
    );

    showGoogleError(
      error.message ||
        "Failed to send report to Google Docs.",
    );
  } finally {
    $("#sendToGoogleDocs")
      .prop("disabled", false)
      .html(
        '<i class="fa fa-cloud-upload"></i> Send to Google Docs',
      );
  }
}

  /* ------------------------------------ Get Google document ------------------------------------ */

  async function getGoogleDocument() {
    if (!googleAccessToken) {
      throw new Error(
        "Google access token is missing.",
      );
    }

    const response = await fetch(
      "https://docs.googleapis.com/v1/documents/" +
        encodeURIComponent(
          GOOGLE_DOC_ID,
        ) +
        "?includeTabsContent=true",
      {
        method: "GET",

        headers: {
          Authorization:
            "Bearer " + googleAccessToken,
        },
      },
    );

    const data = await response.json();

    if (
  response.status === 401 ||
  response.status === 403
) {
  console.error("Google Document access error:", {
    status: response.status,
    data: data,
  });

  throw new Error(
    getGoogleApiError(data) ||
      "Unable to access the Google Document.",
  );
}

    return data;
  }

  function getGoogleDocumentEndIndex(documentData) {
  if (
    documentData &&
    documentData.tabs &&
    documentData.tabs.length
  ) {
    const tab =
      documentData.tabs[0];

    if (
      tab.documentTab &&
      tab.documentTab.body &&
      tab.documentTab.body.content &&
      tab.documentTab.body.content.length
    ) {
      const content =
        tab.documentTab.body.content;

      return content[
        content.length - 1
      ].endIndex;
    }
  }

  if (
    documentData &&
    documentData.body &&
    documentData.body.content &&
    documentData.body.content.length
  ) {
    const content =
      documentData.body.content;

    return content[
      content.length - 1
    ].endIndex;
  }

  return 1;
}

  /* ------------------------------------ Get document end index ------------------------------------ */

  function getDocumentEndIndex(documentData) {
    if (
      documentData.tabs &&
      documentData.tabs.length
    ) {
      const firstTab =
        documentData.tabs[0];

      if (
        firstTab.documentTab &&
        firstTab.documentTab.body &&
        firstTab.documentTab.body.content
      ) {
        return getBodyEndIndex(
          firstTab.documentTab.body.content,
        );
      }
    }

    if (
      documentData.body &&
      documentData.body.content
    ) {
      return getBodyEndIndex(
        documentData.body.content,
      );
    }

    throw new Error(
      "Unable to determine the end of the Google Document.",
    );
  }

  function getBodyEndIndex(content) {
    let endIndex = 1;

    content.forEach(function (element) {
      if (
        typeof element.endIndex ===
        "number"
      ) {
        endIndex = Math.max(
          endIndex,
          element.endIndex,
        );
      }
    });

    return endIndex;
  }

  /* ------------------------------------ Generate Google Docs text ------------------------------------ */

function generateGoogleDocText() {
  const report = currentReport;

  let text = "";
  const boldRanges = [];

  function addText(value) {
    text += value;
  }

  function addBold(value) {
    const start = text.length;

    text += value;

    const end = text.length;

    boldRanges.push({
      start: start,
      end: end,
    });
  }

  // Employee heading - BOLD
  addBold(
    (report.employeeName || "Unknown Employee").toUpperCase() +
      "'s Task"
  );

  addText("\n\n");

  // Tasks
  report.tasks.forEach(function (task, index) {
    // Bold: 1- Ticket ID:
    addBold(
      index +
        1 +
        "- " +
        task.ticketId +
        ":"
    );

    // Normal: description
    addText(
      " " +
        task.description
    );

    // Bold ONLY: Time:
    addText(" - ");
    addBold("Time:");

    // Normal: actual time
    addText(
      " " +
        (task.actualTime || "0") +
        "min, "
    );

    // Bold ONLY: Status:
    addBold("Status:");

    // Normal: status value
    addText(
      " " +
        (task.status || "Done") +
        "."
    );

    addText("\n\n");
  });

  // Bold ONLY: Total Tasks:
  addBold("Total Tasks:");

  // Normal: total task count
  addText(
    " " +
      report.totalTask +
      "\n\n"
  );

  // Bold ONLY: Total Actual Time:
  addBold("Total Actual Time:");

  // Normal: total actual time
  addText(
    " " +
      report.totalActualTime +
      " min\n\n\n\n"
  );

  return {
    text: text,
    boldRanges: boldRanges,
  };
}


  /* ------------------------------------ Google API error ------------------------------------ */

  function getGoogleApiError(data) {
    if (
      data &&
      data.error &&
      data.error.message
    ) {
      return data.error.message;
    }

    if (
      data &&
      data.error_description
    ) {
      return data.error_description;
    }

    return "Google API request failed.";
  }

  /* ------------------------------------ Google error ------------------------------------ */

  function showGoogleError(message) {
    $("#googleStatus")
      .text(message)
      .css("color", "#dc2626");

    setTimeout(function () {
      $("#googleStatus").css(
        "color",
        "",
      );
    }, 5000);
  }

  /* ------------------------------------ Reset Google authentication ------------------------------------ */

  function resetGoogleAuthentication() {
    googleAccessToken = null;
    googleUser = null;

    $("#google-user").addClass("hidden");

    $("#googleSignIn")
      .removeClass("hidden")
      .prop("disabled", false)
      .html(
        '<i class="fa fa-google"></i> Sign in with Google',
      );

    $("#sendToGoogleDocs")
      .addClass("hidden")
      .prop("disabled", false)
      .html(
        '<i class="fa fa-cloud-upload"></i> Send to Google Docs',
      );

    $("#googleStatus")
      .text(
        "Sign in with your Google account to submit this report.",
      )
      .css("color", "");
  }

  /* ------------------------------------ Reset Google button ------------------------------------ */

  function resetGoogleButton() {
    $("#googleSignIn")
      .removeClass("hidden")
      .prop("disabled", false)
      .html(
        '<i class="fa fa-google"></i> Sign in with Google',
      );
  }

  /* ------------------------------------ Copy rich HTML + plain text ------------------------------------ */

  function copyRichTextToClipboard(
    html,
    text,
  ) {
    if (
      navigator.clipboard &&
      window.ClipboardItem &&
      window.isSecureContext
    ) {
      const blobHtml = new Blob(
        [html],
        {
          type: "text/html",
        },
      );

      const blobText = new Blob(
        [text],
        {
          type: "text/plain",
        },
      );

      const clipboardItem =
        new ClipboardItem({
          "text/html": blobHtml,
          "text/plain": blobText,
        });

      navigator.clipboard
        .write([clipboardItem])
        .then(function () {
          showToast(
            "Copied successfully.",
          );
        })
        .catch(function (error) {
          console.error(
            "Rich clipboard error:",
            error,
          );

          fallbackCopy(text);
        });

      return;
    }

    fallbackCopy(text);
  }

  /* ------------------------------------ Fallback copy ------------------------------------ */

  function fallbackCopy(text) {
    const temp = $("<textarea>");

    temp.css({
      position: "fixed",
      left: "-9999px",
      top: "0",
      width: "1px",
      height: "1px",
      opacity: "0",
    });

    temp.val(text);

    $("body").append(temp);

    temp[0].focus();
    temp[0].select();

    try {
      const successful =
        document.execCommand(
          "copy",
        );

      if (successful) {
        showToast(
          "Copied successfully.",
        );
      } else {
        throw new Error(
          "Copy command failed.",
        );
      }
    } catch (error) {
      console.error(
        "Fallback copy error:",
        error,
      );

      alert(
        "Unable to copy the content.",
      );
    }

    temp.remove();
  }

  /* ------------------------------------ Toast ------------------------------------ */

  function showToast(message) {
    $("#toastMessage").text(message);

    $("#toast").addClass("show");

    setTimeout(function () {
      $("#toast").removeClass("show");
    }, 2500);
  }

  /* ------------------------------------ Escape HTML ------------------------------------ */

  function escapeHtml(text) {
    return $("<div>")
      .text(
        text == null
          ? ""
          : text,
      )
      .html();
  }
});