import {
  GOOGLE_CLIENT_ID,
  GOOGLE_DOC_ID,
  GOOGLE_SCOPES,
  buildGoogleDocsBatchUpdateRequests,
  escapeHtml,
  extractReportFromDocument,
  formatFileSize,
  formatMinutesLabel,
  generateEmailHtml,
  generateEmailText,
  generateGoogleDocText,
  getGoogleApiError,
  getGoogleDocumentEndIndex,
  getStatusVariant,
} from './src/extractorCore.js';
import {
  computeTokenExpiry,
  formatFirebaseAuthError,
  isAccessTokenValid,
  isGoogleAuthErrorStatus,
} from './src/authHelpers.js';
import {
  signInWithGoogleFirebase,
  signOutFirebase,
  subscribeToPersistentAuth,
} from './src/firebaseAuth.js';
import { initThemeController } from './src/themeManager.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

$(document).ready(function () {
  initThemeController();
  // Persistent Firebase Authentication state (restored via browserLocalPersistence)
  let authInitialized = false;
  let firebaseUser = null;
  let isSigningIn = false;

  // Separate short-lived Google Docs API OAuth access token (strictly in memory)
  let googleTokenClient = null;
  let googleAccessToken = null;
  let googleAccessTokenExpiresAt = 0;
  let pendingTokenResolve = null;
  let pendingTokenReject = null;

  // Report UI state
  let currentReport = null;
  let currentCategoryFilter = 'all';
  let isSending = false;
  let toastTimer = null;

  /* ------------------------------------ Persistent Firebase Auth Initialization ------------------------------------ */

  renderAuthState();

  subscribeToPersistentAuth(function (state) {
    authInitialized = Boolean(state.initialized);
    firebaseUser = state.user || null;

    if (!firebaseUser) {
      clearGoogleDocsAccessToken();
    }

    renderAuthState();
  });

  function renderAuthState() {
    if (!authInitialized) {
      $('#headerAuthLoading').removeClass('hidden');
      $('#headerSignInBtn').addClass('hidden');
      $('#headerGoogleStatus').addClass('hidden');

      $('#googleAuthLoading').removeClass('hidden');
      $('#google-user').addClass('hidden');
      $('#googleSignIn').addClass('hidden');
      $('#sendToGoogleDocs').addClass('hidden');
      setGoogleStatus('Checking sign-in status...');
      return;
    }

    $('#headerAuthLoading').addClass('hidden');
    $('#googleAuthLoading').addClass('hidden');

    if (firebaseUser) {
      const displayName = firebaseUser.displayName || 'Google Account';
      const email = firebaseUser.email || '';
      const initial = (displayName.charAt(0) || email.charAt(0) || 'G').toUpperCase();

      $('#headerSignInBtn').addClass('hidden');
      $('#headerGoogleEmail').text(email || displayName);
      $('#headerGoogleStatus').removeClass('hidden');

      $('#googleUserAvatar').text(initial);
      $('#googleUserName').text(displayName);
      $('#googleUserEmail').text(email);
      $('#google-user').removeClass('hidden');

      $('#googleSignIn').addClass('hidden');
      $('#sendToGoogleDocs').removeClass('hidden');

      if (isAccessTokenValid(googleAccessToken, googleAccessTokenExpiresAt)) {
        setGoogleStatus('Google account connected. Your report is ready to submit.', 'success');
      } else {
        setGoogleStatus(
          'Signed in as ' +
            (email || displayName) +
            '. Click Submit to Google Docs to submit (you will be prompted if Google Docs access needs renewal).',
          'success'
        );
      }
    } else {
      $('#headerGoogleStatus').addClass('hidden');
      $('#headerGoogleEmail').text('');
      $('#headerSignInBtn').removeClass('hidden').prop('disabled', isSigningIn);

      $('#google-user').addClass('hidden');
      $('#sendToGoogleDocs')
        .addClass('hidden')
        .prop('disabled', false)
        .html(getSubmitDocsButtonMarkup());
      resetGoogleSignInButton();

      setGoogleStatus('Sign in with your Google account to submit this report.');
    }
  }

  /* ------------------------------------ Upload & File Handling ------------------------------------ */

  $('#fileInput').on('change', function (e) {
    const file = e.target.files && e.target.files[0];
    processSelectedFile(file);
  });

  function processSelectedFile(file) {
    clearUploadError();

    // Preserve persistent Firebase login across uploads — only reset report state
    currentReport = null;
    currentCategoryFilter = 'all';

    if (!file) {
      resetInterfaceToEmpty();
      return;
    }

    if (!/\.html?$/i.test(file.name)) {
      showUploadError(
        'Unsupported file format. Please upload an employee task report with a .html or .htm extension.'
      );
      showToast('Please select a valid .html or .htm file.', 'error');
      $('#fileInput').val('');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      showUploadError('This file exceeds the 5 MB limit. Please upload a standard HTML timesheet.');
      showToast('File is too large to process.', 'error');
      $('#fileInput').val('');
      return;
    }

    $('#fileLabel').text(file.name);
    $('#fileSize').text(formatFileSize(file.size));
    $('#selectedFileBar').removeClass('hidden');
    $('#fileDropZone').addClass('is-compact');
    $('#uploadProgress').removeClass('hidden');

    const reader = new FileReader();

    reader.onload = function (event) {
      try {
        const html = String(event.target.result || '');
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const report = extractReportFromDocument(doc);

        currentReport = report;
        renderExtractedReport(report);

        if (report.tasks.length > 0) {
          showToast(
            'Extracted ' +
              report.tasks.length +
              (report.tasks.length === 1 ? ' task' : ' tasks') +
              ' from ' +
              file.name +
              '.',
            'success'
          );
        } else {
          showToast('No matching task tables were found in this file.', 'error');
        }
      } catch (err) {
        console.error('HTML parsing error:', err);
        showUploadError('Could not read the uploaded HTML report. Please verify the file and try again.');
        showToast('Failed to parse the uploaded HTML file.', 'error');
      } finally {
        $('#uploadProgress').addClass('hidden');
      }
    };

    reader.onerror = function () {
      $('#uploadProgress').addClass('hidden');
      showUploadError('Unable to read the selected file. Please try selecting it again.');
      showToast('Error reading file.', 'error');
    };

    reader.readAsText(file);
  }

  $('#resetFileBtn').on('click', function () {
    $('#fileInput').val('');
    currentReport = null;
    currentCategoryFilter = 'all';
    clearUploadError();
    resetInterfaceToEmpty();
    showToast('Uploaded report cleared.', 'success');
  });

  function resetInterfaceToEmpty() {
    $('#fileLabel').text('Choose HTML File');
    $('#fileSize').text('');
    $('#selectedFileBar').addClass('hidden');
    $('#fileDropZone').removeClass('is-compact');
    $('#uploadProgress').addClass('hidden');
    $('#emptyWorkflow').removeClass('hidden');
    $('#result-section').addClass('hidden');
    $('#actions-section').addClass('hidden');
    $('#google-section').addClass('hidden');
    $('#result').empty();
  }

  function showUploadError(message) {
    $('#uploadErrorMessage').text(message);
    $('#uploadError').removeClass('hidden');
  }

  function clearUploadError() {
    $('#uploadErrorMessage').text('');
    $('#uploadError').addClass('hidden');
  }

  /* ------------------------------------ Drag and Drop ------------------------------------ */

  const $fileDropZone = $('#fileDropZone');

  $fileDropZone.on('dragenter dragover', function (e) {
    e.preventDefault();
    e.stopPropagation();
    $fileDropZone.addClass('drag-over');
  });

  $fileDropZone.on('dragleave', function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.target === $fileDropZone[0]) {
      $fileDropZone.removeClass('drag-over');
    }
  });

  $fileDropZone.on('drop', function (e) {
    e.preventDefault();
    e.stopPropagation();
    $fileDropZone.removeClass('drag-over');

    const files = e.originalEvent.dataTransfer && e.originalEvent.dataTransfer.files;
    if (!files || !files.length) return;

    const file = files[0];
    if (!/\.html?$/i.test(file.name)) {
      showUploadError('Unsupported file format. Please drop a .html or .htm file.');
      showToast('Please drop an HTML file.', 'error');
      return;
    }

    try {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      $('#fileInput')[0].files = dataTransfer.files;
      $('#fileInput').trigger('change');
    } catch {
      processSelectedFile(file);
    }
  });

  $fileDropZone.on('click', function (e) {
    if ($(e.target).is('label') || $(e.target).closest('label').length) {
      return;
    }
    $('#fileInput').trigger('click');
  });

  /* ------------------------------------ Render Extracted Report ------------------------------------ */

  function renderExtractedReport(report) {
    $('#emptyWorkflow').addClass('hidden');
    $('#result-section').removeClass('hidden');

    if (!report.tasks.length) {
      $('#summaryGrid').addClass('hidden');
      $('#tableToolbar').addClass('hidden');
      $('#actions-section').addClass('hidden');
      $('#google-section').addClass('hidden');
      $('#copyHtml').addClass('hidden');

      $('#result').html(
        '<div class="no-result">' +
          'No matching task table found. Make sure your HTML report includes columns named "Ticket ID", "Description", and "Task Details".' +
          '</div>'
      );
      return;
    }

    $('#summaryGrid').removeClass('hidden');
    $('#tableToolbar').removeClass('hidden');

    // Update 6 summary cards
    $('#summaryEmployeeName').text(report.employeeName || 'Not Available');
    $('#summaryTotalTasks').text(String(report.totalTask));
    $('#summaryTodayTasks').text(String(report.todayTasks.length));
    $('#summaryAdhocTasks').text(String(report.adhocTasks.length));
    $('#summaryEstTime').text(formatMinutesLabel(report.totalEstimatedTime));
    $('#summaryActTime').text(formatMinutesLabel(report.totalActualTime));

    // Update category filter tab counts
    $('#filterCountAll').text(String(report.totalTask));
    $('#filterCountToday').text(String(report.todayTasks.length));
    $('#filterCountAdhoc').text(String(report.adhocTasks.length));

    setActiveFilterTab('all');
    renderTaskTable(report.tasks, 'all');

    // Wire Copy Formatted HTML (clean formatted HTML without serial numbering)
    const emailHtml = generateEmailHtml(report.employeeName, report.tasks);
    const emailTextCompanion = generateEmailText(report.employeeName, report.tasks);

    $('#copyHtml')
      .removeClass('hidden')
      .off('click')
      .on('click', function () {
        copyRichTextToClipboard(
          emailHtml,
          emailTextCompanion,
          'Formatted HTML report copied to clipboard.'
        );
      });

    $('#actions-section').removeClass('hidden');
    $('#google-section').removeClass('hidden');
    renderAuthState();
  }

  function renderTaskTable(allTasks, filter) {
    const filtered =
      filter === 'today'
        ? allTasks.filter((t) => t.category === 'today')
        : filter === 'adhoc'
          ? allTasks.filter((t) => t.category === 'adhoc')
          : allTasks;

    $('#visibleTaskCount').text(
      'Showing ' + filtered.length + ' of ' + allTasks.length + (allTasks.length === 1 ? ' task' : ' tasks')
    );

    if (!filtered.length) {
      $('#result').html(
        '<div class="no-result">No tasks in this category for the uploaded report.</div>'
      );
      return;
    }

    let html = '<div class="table-wrapper">';
    html += '<table class="task-table">';
    html += '<thead><tr>';
    html += '<th>Ticket ID</th>';
    html += '<th>Description</th>';
    html += '<th>Task Details</th>';
    html += '<th class="num-col">Estimated Time</th>';
    html += '<th class="num-col">Actual Time</th>';
    html += '<th>Status</th>';
    html += '<th>Category</th>';
    html += '</tr></thead>';
    html += '<tbody>';

    filtered.forEach(function (task) {
      const statusVariant = getStatusVariant(task.status);
      const isToday = task.category === 'today';

      html += '<tr>';
      html += '<td class="ticket-cell mono">' + escapeHtml(task.ticketId || '—') + '</td>';
      html += '<td class="desc-cell">' + escapeHtml(task.description || '—') + '</td>';

      html += '<td class="details-cell">';
      if (task.client || task.serviceType || task.taskName) {
        if (task.client) {
          html +=
            '<span class="detail-line"><span class="detail-key">Client:</span> ' +
            escapeHtml(task.client) +
            '</span>';
        }
        if (task.serviceType) {
          html +=
            '<span class="detail-line"><span class="detail-key">Service:</span> ' +
            escapeHtml(task.serviceType) +
            '</span>';
        }
        if (task.taskName) {
          html +=
            '<span class="detail-line"><span class="detail-key">Task:</span> ' +
            escapeHtml(task.taskName) +
            '</span>';
        }
      } else {
        html += '<span>—</span>';
      }
      html += '</td>';

      html +=
        '<td class="num-col mono">' +
        escapeHtml(task.estimatedTime !== '' ? task.estimatedTime + ' min' : '0 min') +
        '</td>';
      html +=
        '<td class="num-col mono">' +
        escapeHtml(task.actualTime !== '' ? task.actualTime + ' min' : '0 min') +
        '</td>';

      html +=
        '<td><span class="status-badge status-' +
        statusVariant +
        '">' +
        escapeHtml(task.status || 'Done') +
        '</span></td>';

      html +=
        '<td><span class="category-tag ' +
        (isToday ? 'category-today' : 'category-adhoc') +
        '">' +
        (isToday ? "Today's Task" : 'Ad-hoc Task') +
        '</span></td>';

      html += '</tr>';
    });

    html += '</tbody></table></div>';
    $('#result').html(html);
  }

  $('.filter-tab').on('click', function () {
    const nextFilter = $(this).data('filter') || 'all';
    currentCategoryFilter = nextFilter;
    setActiveFilterTab(nextFilter);
    if (currentReport) {
      renderTaskTable(currentReport.tasks, nextFilter);
    }
  });

  function setActiveFilterTab(filter) {
    $('.filter-tab').each(function () {
      const active = $(this).data('filter') === filter;
      $(this).toggleClass('active', active).attr('aria-selected', String(active));
    });
  }

  /* ------------------------------------ Firebase Persistent Sign-In & Sign-Out ------------------------------------ */

  $('#headerSignInBtn, #googleSignIn').on('click', function () {
    handlePersistentSignIn();
  });

  $('#headerDisconnectGoogle, #googlePanelSignOut').on('click', function () {
    handleExplicitSignOut();
  });

  async function handlePersistentSignIn() {
    if (isSigningIn) return;
    isSigningIn = true;

    $('#headerSignInBtn').prop('disabled', true);
    $('#googleSignIn')
      .prop('disabled', true)
      .html('<span class="spinner" aria-hidden="true"></span><span>Signing in...</span>');

    try {
      await signInWithGoogleFirebase();
      showToast('Signed in with Google.', 'success');
    } catch (error) {
      console.error('Firebase Google sign-in error:', error);
      const message = formatFirebaseAuthError(error);
      showGoogleError(message);
      showToast(message, 'error');
    } finally {
      isSigningIn = false;
      renderAuthState();
    }
  }

  async function handleExplicitSignOut() {
    try {
      clearGoogleDocsAccessToken(true);
      await signOutFirebase();
      showToast('Signed out successfully.', 'success');
    } catch (error) {
      console.error('Sign out error:', error);
      showToast('Unable to sign out right now. Please try again.', 'error');
    }
  }

  /* ------------------------------------ Separate Google Docs OAuth Access Token Handling ------------------------------------ */

  function clearGoogleDocsAccessToken(shouldRevoke) {
    const tokenToRevoke = googleAccessToken;
    googleAccessToken = null;
    googleAccessTokenExpiresAt = 0;

    if (
      shouldRevoke &&
      tokenToRevoke &&
      window.google &&
      window.google.accounts &&
      window.google.accounts.oauth2 &&
      typeof window.google.accounts.oauth2.revoke === 'function'
    ) {
      try {
        window.google.accounts.oauth2.revoke(tokenToRevoke, function () {});
      } catch {
        // Ignore non-fatal revocation errors on sign-out
      }
    }
  }

  function requestGoogleDocsAccessToken(options) {
    const promptMode = (options && options.prompt) || '';
    const loginHint = (options && options.hint) || (firebaseUser && firebaseUser.email) || '';

    return new Promise(function (resolve, reject) {
      if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
        reject(
          new Error(
            'Google Docs authorization library could not be loaded. Please refresh the page and try again.'
          )
        );
        return;
      }

      try {
        if (!googleTokenClient) {
          googleTokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: GOOGLE_SCOPES,
            callback: function (response) {
              const res = pendingTokenResolve;
              const rej = pendingTokenReject;
              pendingTokenResolve = null;
              pendingTokenReject = null;

              if (!response || response.error || !response.access_token) {
                clearGoogleDocsAccessToken(false);
                if (rej) {
                  rej(
                    new Error(
                      (response && (response.error_description || response.error)) ||
                        'Google Docs authorization was cancelled or failed.'
                    )
                  );
                }
                return;
              }

              // Stored strictly in memory — never written to localStorage or sessionStorage
              googleAccessToken = response.access_token;
              googleAccessTokenExpiresAt = computeTokenExpiry(response.expires_in);
              if (res) res(googleAccessToken);
            },
            error_callback: function () {
              const rej = pendingTokenReject;
              pendingTokenResolve = null;
              pendingTokenReject = null;
              if (rej) {
                rej(new Error('Google Docs authorization popup was closed or blocked. Please try again.'));
              }
            },
          });
        }

        pendingTokenResolve = resolve;
        pendingTokenReject = reject;

        const tokenRequest = { prompt: promptMode };
        if (loginHint) {
          tokenRequest.hint = loginHint;
        }
        googleTokenClient.requestAccessToken(tokenRequest);
      } catch (error) {
        pendingTokenResolve = null;
        pendingTokenReject = null;
        reject(error);
      }
    });
  }

  async function ensureValidGoogleDocsToken(forceConsent) {
    if (!forceConsent && isAccessTokenValid(googleAccessToken, googleAccessTokenExpiresAt)) {
      return googleAccessToken;
    }

    clearGoogleDocsAccessToken(false);
    return await requestGoogleDocsAccessToken({
      prompt: forceConsent ? 'consent' : '',
      hint: firebaseUser ? firebaseUser.email : '',
    });
  }

  /* ------------------------------------ Google Docs Submission (with Confirmation & Graceful Re-Auth) ------------------------------------ */

  $('#sendToGoogleDocs').on('click', function () {
    if (!currentReport || !currentReport.tasks.length) {
      showToast('Please upload and extract a report first.', 'error');
      return;
    }
    if (!firebaseUser) {
      showToast('Please sign in with Google first.', 'error');
      return;
    }
    if (isSending) return;

    openConfirmModal();
  });

  function openConfirmModal() {
    $('#confirmEmpName').text((currentReport.employeeName || 'Unknown Employee').toUpperCase());
    $('#confirmTaskCount').text(String(currentReport.totalTask));
    $('#confirmActualTime').text(formatMinutesLabel(currentReport.totalActualTime));
    $('#confirmModal').removeClass('hidden');
  }

  function closeConfirmModal() {
    $('#confirmModal').addClass('hidden');
  }

  $('#confirmCancelBtn').on('click', function () {
    closeConfirmModal();
  });

  $('#confirmModal').on('click', function (e) {
    if (e.target === this) closeConfirmModal();
  });

  $('#confirmSubmitBtn').on('click', function () {
    closeConfirmModal();
    sendToGoogleDocs();
  });

  async function submitReportWithToken(token) {
    const documentData = await getGoogleDocument(token);
    const endIndex = getGoogleDocumentEndIndex(documentData);
    const insertIndex = Math.max(1, endIndex - 1);

    const reportData = generateGoogleDocText(currentReport);
    const requests = buildGoogleDocsBatchUpdateRequests(insertIndex, reportData);

    const response = await fetch(
      'https://docs.googleapis.com/v1/documents/' +
        encodeURIComponent(GOOGLE_DOC_ID) +
        ':batchUpdate',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      const err = new Error(getGoogleApiError(data) || 'Failed to send report to Google Docs.');
      err.status = response.status;
      throw err;
    }

    return data;
  }

  async function sendToGoogleDocs() {
    if (!currentReport || !firebaseUser || isSending) return;

    isSending = true;
    $('#sendToGoogleDocs')
      .prop('disabled', true)
      .html('<span class="spinner" aria-hidden="true"></span><span>Submitting...</span>');

    try {
      let token = await ensureValidGoogleDocsToken(false);

      try {
        await submitReportWithToken(token);
      } catch (firstError) {
        if (isGoogleAuthErrorStatus(firstError.status)) {
          // Google Docs OAuth access token expired or was revoked — re-authorize gracefully
          // without logging the user out of Firebase Authentication
          setGoogleStatus('Google Docs authorization expired. Requesting fresh access...', 'error');
          token = await ensureValidGoogleDocsToken(true);
          await submitReportWithToken(token);
        } else {
          throw firstError;
        }
      }

      setGoogleStatus(
        'Report appended to your configured master Google Document at ' +
          new Date().toLocaleTimeString() +
          '.',
        'success'
      );
      showToast('Report successfully sent to Google Docs.', 'success');
    } catch (error) {
      console.error('Google Docs submission error:', error);
      const msg = error.message || 'Failed to send report to Google Docs.';
      showGoogleError(msg);
      showToast(msg, 'error');
    } finally {
      isSending = false;
      $('#sendToGoogleDocs')
        .prop('disabled', false)
        .html(getSubmitDocsButtonMarkup());
    }
  }

  async function getGoogleDocument(token) {
    if (!token) {
      const err = new Error('Google Docs access token is missing.');
      err.status = 401;
      throw err;
    }

    const response = await fetch(
      'https://docs.googleapis.com/v1/documents/' +
        encodeURIComponent(GOOGLE_DOC_ID) +
        '?includeTabsContent=true',
      {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + token },
      }
    );

    const data = await response.json();
    if (!response.ok) {
      const err = new Error(getGoogleApiError(data) || 'Unable to access the Google Document.');
      err.status = response.status;
      throw err;
    }

    return data;
  }

  function setGoogleStatus(message, variant) {
    const $el = $('#googleStatus');
    $el.text(message).removeClass('is-error is-success');
    if (variant === 'error') $el.addClass('is-error');
    if (variant === 'success') $el.addClass('is-success');
  }

  function showGoogleError(message) {
    setGoogleStatus(message, 'error');
  }

  function resetGoogleSignInButton() {
    $('#googleSignIn')
      .removeClass('hidden')
      .prop('disabled', isSigningIn)
      .html(getGoogleSignInButtonMarkup());
  }

  function getGoogleSignInButtonMarkup() {
    return (
      '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">' +
      '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
      '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
      '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>' +
      '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>' +
      '</svg><span>Sign in with Google</span>'
    );
  }

  function getSubmitDocsButtonMarkup() {
    return (
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>' +
      '<polyline points="17 8 12 3 7 8"/>' +
      '<line x1="12" y1="3" x2="12" y2="15"/>' +
      '</svg><span>Submit to Google Docs</span>'
    );
  }

  /* ------------------------------------ Clipboard Utilities (Formatted HTML Only) ------------------------------------ */

  function copyRichTextToClipboard(html, plainFallback, successMessage) {
    if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
      const clipboardItem = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainFallback], { type: 'text/plain' }),
      });

      navigator.clipboard
        .write([clipboardItem])
        .then(function () {
          showToast(successMessage, 'success');
        })
        .catch(function () {
          fallbackCopy(plainFallback, successMessage);
        });
      return;
    }

    fallbackCopy(plainFallback, successMessage);
  }

  function fallbackCopy(text, successMessage) {
    const $temp = $('<textarea>');
    $temp.css({
      position: 'fixed',
      left: '-9999px',
      top: '0',
      width: '1px',
      height: '1px',
      opacity: '0',
    });
    $temp.val(text);
    $('body').append($temp);
    $temp[0].focus();
    $temp[0].select();

    try {
      const ok = document.execCommand('copy');
      if (ok) {
        showToast(successMessage, 'success');
      } else {
        throw new Error('Copy command failed.');
      }
    } catch (error) {
      console.error('Fallback copy error:', error);
      showToast('Unable to copy automatically. Please try again.', 'error');
    }

    $temp.remove();
  }

  /* ------------------------------------ Toast Notifications ------------------------------------ */

  function showToast(message, type) {
    const $toast = $('#toast');
    $('#toastMessage').text(message);
    $toast.toggleClass('toast-error', type === 'error');
    $toast.addClass('show');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      $toast.removeClass('show');
    }, 3000);
  }
});
