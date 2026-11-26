function rowsToObjects(result) {
  const columns = result.columns || [];
  return result.rows.map((row) => {
    const object = {};
    columns.forEach((column, index) => {
      object[column] = row[index];
    });
    return object;
  });
}

function serializeEvent(row) {
  return {
    id: Number(row.id),
    title: String(row.title),
    description: String(row.description),
    event_date: String(row.event_date),
    event_time: String(row.event_time || ''),
    location: String(row.location || ''),
    type: String(row.type),
    is_published: Number(row.is_published) === 1,
    created_at: String(row.created_at)
  };
}

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

module.exports = { rowsToObjects, serializeEvent, sendError, asyncHandler };
