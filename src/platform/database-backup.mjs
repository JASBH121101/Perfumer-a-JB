const FORMAT = "jb-postgres-backup-v1";
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const MAX_TABLES = 200;
const MAX_ROWS = 100000;
const MAX_COLUMNS = 200;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  const normalized = String(value || "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/u.test(normalized) || normalized.length % 4 !== 0) {
    throw new TypeError("La clave o el sobre cifrado no tienen formato Base64 válido.");
  }
  const binary = atob(normalized);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function requireCrypto() {
  if (!globalThis.crypto?.subtle || typeof globalThis.crypto.getRandomValues !== "function") {
    throw new Error("Web Crypto no está disponible en este entorno.");
  }
  return globalThis.crypto;
}

function requireDatabaseClient(database) {
  if (!database?.client || typeof database.client.query !== "function") {
    throw new TypeError("El respaldo requiere una conexión PostgreSQL transaccional.");
  }
  return database.client;
}

function requireBucket(bucket) {
  if (!bucket || typeof bucket.put !== "function" || typeof bucket.get !== "function") {
    throw new Error("El almacenamiento privado R2 no está configurado.");
  }
  return bucket;
}

function quoteIdentifier(value) {
  const identifier = String(value ?? "");
  if (!/^[a-z_][a-z0-9_]{0,62}$/u.test(identifier)) {
    throw new TypeError("El esquema contiene un identificador PostgreSQL no permitido.");
  }
  return '"' + identifier.replace(/"/gu, '""') + '"';
}

function normalizeValue(value) {
  if (value instanceof Date) return { $jbType: "date", value: value.toISOString() };
  if (value instanceof Uint8Array) return { $jbType: "bytes", value: bytesToBase64(value) };
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (value && typeof value === "object") {
    const result = {};
    for (const [key, item] of Object.entries(value)) result[key] = normalizeValue(item);
    return result;
  }
  if (typeof value === "bigint") return { $jbType: "bigint", value: value.toString() };
  return value;
}

function restoreValue(value) {
  if (Array.isArray(value)) return value.map(restoreValue);
  if (value && typeof value === "object") {
    if (value.$jbType === "date") return new Date(value.value);
    if (value.$jbType === "bytes") return base64ToBytes(value.value);
    if (value.$jbType === "bigint") return value.value;
    const result = {};
    for (const [key, item] of Object.entries(value)) result[key] = restoreValue(item);
    return result;
  }
  return value;
}

function stableStringify(value) {
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ":" + stableStringify(value[key])
    ).join(",") + "}";
  }
  return JSON.stringify(value);
}

async function digest(bytes) {
  const hash = await requireCrypto().subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, "0")).join("");
}

function readEncryptionKey(secret) {
  const bytes = base64ToBytes(secret);
  if (bytes.byteLength !== 32) {
    throw new Error("BACKUP_ENCRYPTION_KEY debe contener exactamente 32 bytes codificados en Base64.");
  }
  return bytes;
}

async function importEncryptionKey(secret) {
  return requireCrypto().subtle.importKey("raw", readEncryptionKey(secret), "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function readDatabaseSchema(client) {
  const [tablesResult, rlsResult, columnsResult, foreignKeysResult] = await Promise.all([
    client.query(
      "SELECT table_name FROM information_schema.tables " +
      "WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name"
    ),
    client.query(
      "SELECT c.relname AS table_name,c.relrowsecurity,c.relforcerowsecurity " +
      "FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace " +
      "WHERE n.nspname='public' AND c.relkind IN ('r','p')"
    ),
    client.query(
      "SELECT table_name,column_name,ordinal_position,data_type,udt_name,is_nullable,column_default,is_identity,is_generated " +
      "FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position"
    ),
    client.query(
      "SELECT child.relname AS table_name,child_column.attname AS column_name," +
      "parent_schema.nspname AS foreign_table_schema,parent.relname AS foreign_table_name," +
      "parent_column.attname AS foreign_column_name,con.condeferrable AS is_deferrable," +
      "con.condeferred AS initially_deferred FROM pg_constraint con " +
      "JOIN pg_class child ON child.oid=con.conrelid " +
      "JOIN pg_namespace child_schema ON child_schema.oid=child.relnamespace " +
      "JOIN pg_class parent ON parent.oid=con.confrelid " +
      "JOIN pg_namespace parent_schema ON parent_schema.oid=parent.relnamespace " +
      "JOIN LATERAL unnest(con.conkey,con.confkey) WITH ORDINALITY AS key_columns(child_attnum,parent_attnum,position) ON TRUE " +
      "JOIN pg_attribute child_column ON child_column.attrelid=child.oid AND child_column.attnum=key_columns.child_attnum " +
      "JOIN pg_attribute parent_column ON parent_column.attrelid=parent.oid AND parent_column.attnum=key_columns.parent_attnum " +
      "WHERE con.contype='f' AND child_schema.nspname='public' " +
      "ORDER BY child.relname,key_columns.position"
    ),
  ]);
  const tableNames = (tablesResult.rows || []).map(row => String(row.table_name));
  if (!tableNames.length || tableNames.length > MAX_TABLES) throw new Error("La cantidad de tablas supera el límite de seguridad del respaldo.");
  const restrictedTables = (rlsResult.rows || []).filter(row => row.relrowsecurity || row.relforcerowsecurity);
  if (restrictedTables.length) {
    throw new Error("No se puede certificar un respaldo completo cuando hay tablas con Row-Level Security habilitado: " +
      restrictedTables.map(row => String(row.table_name)).join(", "));
  }
  const allowed = new Set(tableNames);
  const columnsByTable = new Map(tableNames.map(name => [name, []]));
  for (const row of columnsResult.rows || []) {
    const table = String(row.table_name);
    if (!allowed.has(table)) continue;
    const columns = columnsByTable.get(table);
    columns.push({
      name: String(row.column_name),
      position: Number(row.ordinal_position),
      dataType: String(row.data_type),
      udtName: String(row.udt_name),
      nullable: row.is_nullable === "YES",
      defaultValue: row.column_default == null ? null : String(row.column_default),
      identity: row.is_identity === "YES",
      generated: String(row.is_generated || "NEVER"),
    });
  }
  const externalReferences = (foreignKeysResult.rows || []).filter(row =>
    row.foreign_table_schema !== "public" || !allowed.has(String(row.foreign_table_name))
  );
  if (externalReferences.length) {
    throw new Error("El esquema contiene claves foráneas fuera de public; respaldo y restauración completa no admitidos.");
  }
  const foreignKeys = (foreignKeysResult.rows || []).filter(row =>
    allowed.has(String(row.table_name)) && allowed.has(String(row.foreign_table_name))
  ).map(row => ({
    table: String(row.table_name),
    column: String(row.column_name),
    referencesTable: String(row.foreign_table_name),
    referencesColumn: String(row.foreign_column_name),
    deferrable: row.is_deferrable === true || row.is_deferrable === "YES",
    initiallyDeferred: row.initially_deferred === true || row.initially_deferred === "YES",
  }));
  for (const [name, columns] of columnsByTable) {
    if (!columns.length || columns.length > MAX_COLUMNS) throw new Error("La tabla " + name + " no cumple el límite de columnas.");
  }
  const tables = tableNames.map(name => ({ name, columns: columnsByTable.get(name) }));
  return { tables, foreignKeys, fingerprint: await digest(encoder.encode(stableStringify({ tables, foreignKeys }))) };
}

async function withClientTransaction(client, work, { readOnly = false } = {}) {
  await client.query(readOnly
    ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    : "BEGIN");
  try {
    const result = await work();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    throw error;
  }
}

async function collectSnapshot(database) {
  const client = requireDatabaseClient(database);
  return withClientTransaction(client, async () => {
    const schema = await readDatabaseSchema(client);
    const data = [];
    let totalRows = 0;
    for (const table of schema.tables) {
      const result = await client.query(
        "SELECT * FROM " + quoteIdentifier("public") + "." + quoteIdentifier(table.name)
      );
      const rows = result.rows || [];
      totalRows += rows.length;
      if (totalRows > MAX_ROWS) throw new Error("El respaldo supera el límite de filas permitido.");
      data.push({ table: table.name, rows: rows.map(normalizeValue) });
    }
    return {
      format: FORMAT,
      createdAt: new Date().toISOString(),
      schema,
      data,
      rowCount: totalRows,
    };
  }, { readOnly: true });
}

async function encryptSnapshot(snapshot, secret) {
  const key = await importEncryptionKey(secret);
  const crypto = requireCrypto();
  const plaintext = encoder.encode(JSON.stringify(snapshot));
  if (plaintext.byteLength > MAX_BACKUP_BYTES) throw new Error("El respaldo supera el límite de 10 MiB.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  const envelope = {
    format: FORMAT,
    algorithm: "AES-256-GCM",
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    sha256: await digest(plaintext),
    createdAt: snapshot.createdAt,
    rowCount: snapshot.rowCount,
    tableCount: snapshot.schema.tables.length,
    schemaFingerprint: snapshot.schema.fingerprint,
  };
  const bytes = encoder.encode(JSON.stringify(envelope));
  return { bytes, envelope };
}

async function decryptSnapshot(envelopeBytes, secret) {
  let envelope;
  try { envelope = JSON.parse(decoder.decode(envelopeBytes)); }
  catch { throw new Error("El archivo de respaldo no contiene un sobre válido."); }
  if (envelope?.format !== FORMAT || envelope.algorithm !== "AES-256-GCM") {
    throw new Error("El formato o algoritmo del respaldo no está admitido.");
  }
  const key = await importEncryptionKey(secret);
  let plaintext;
  try {
    plaintext = new Uint8Array(await requireCrypto().subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(envelope.iv) },
      key,
      base64ToBytes(envelope.ciphertext),
    ));
  } catch {
    throw new Error("No se pudo autenticar o descifrar el respaldo; no se modificó la base de datos.");
  }
  if (await digest(plaintext) !== envelope.sha256) {
    throw new Error("La huella SHA-256 del respaldo no coincide.");
  }
  let snapshot;
  try { snapshot = JSON.parse(decoder.decode(plaintext)); }
  catch { throw new Error("El contenido descifrado no es JSON válido."); }
  if (snapshot?.format !== FORMAT || !Array.isArray(snapshot.data) || !snapshot.schema?.fingerprint) {
    throw new Error("El contenido del respaldo está incompleto.");
  }
  if (envelope.schemaFingerprint !== snapshot.schema.fingerprint ||
      Number(envelope.rowCount) !== Number(snapshot.rowCount) ||
      Number(envelope.tableCount) !== Number(snapshot.schema.tables.length)) {
    throw new Error("Los metadatos del sobre no coinciden con el contenido autenticado.");
  }
  return snapshot;
}

export async function createEncryptedDatabaseBackup({ database, bucket, encryptionKey }) {
  const targetBucket = requireBucket(bucket);
  if (!String(encryptionKey || "").trim()) throw new Error("Falta configurar el secreto BACKUP_ENCRYPTION_KEY.");
  const snapshot = await collectSnapshot(database);
  const encrypted = await encryptSnapshot(snapshot, encryptionKey);
  const key = "__private_backups/" + Date.now() + "-" + requireCrypto().randomUUID() + ".jbdbk";
  await targetBucket.put(key, encrypted.bytes, {
    httpMetadata: {
      contentType: "application/vnd.perfumeria-jb.database-backup",
      cacheControl: "private, no-store, max-age=0",
    },
    customMetadata: {
      format: FORMAT,
      algorithm: "AES-256-GCM",
      schemaFingerprint: snapshot.schema.fingerprint,
      encrypted: "true",
    },
  });
  return {
    key,
    sizeBytes: encrypted.bytes.byteLength,
    rowCount: snapshot.rowCount,
    tableCount: snapshot.schema.tables.length,
    schemaFingerprint: snapshot.schema.fingerprint,
    createdAt: snapshot.createdAt,
  };
}

function insertionOrder(schema) {
  const names = schema.tables.map(table => table.name);
  const dependencies = new Map(names.map(name => [name, new Set()]));
  const selfReferences = [];
  for (const fk of schema.foreignKeys) {
    if (fk.table === fk.referencesTable) {
      selfReferences.push(fk);
      continue;
    }
    dependencies.get(fk.table)?.add(fk.referencesTable);
  }
  const ordered = [];
  const remaining = new Set(names);
  while (remaining.size) {
    const ready = [...remaining].filter(name =>
      [...(dependencies.get(name) || [])].every(parent => !remaining.has(parent))
    ).sort();
    if (!ready.length) {
      const cycleEdges = schema.foreignKeys.filter(fk =>
        remaining.has(fk.table) && remaining.has(fk.referencesTable) && fk.table !== fk.referencesTable
      );
      if (!cycleEdges.length || cycleEdges.some(fk => !fk.deferrable)) {
        throw new Error("El esquema contiene dependencias circulares no diferibles; restauración cancelada sin cambios.");
      }
      return { ordered: [...ordered, ...[...remaining].sort()], deferConstraints: true };
    }
    for (const name of ready) {
      remaining.delete(name);
      ordered.push(name);
    }
  }
  return { ordered, deferConstraints: selfReferences.some(fk => fk.deferrable) };
}

function identifierColumns(table) {
  return table.columns.map(column => quoteIdentifier(column.name)).join(",");
}

async function restoreRows(client, snapshot, schema) {
  const snapshotTables = new Map(snapshot.data.map(table => [table.table, table]));
  if (snapshotTables.size !== schema.tables.length || schema.tables.some(table => !snapshotTables.has(table.name))) {
    throw new Error("Las tablas del respaldo no coinciden con el esquema actual.");
  }
  const order = insertionOrder(snapshot.schema);
  if (order.deferConstraints) await client.query("SET CONSTRAINTS ALL DEFERRED");
  const targets = schema.tables.map(table =>
    quoteIdentifier("public") + "." + quoteIdentifier(table.name)
  );
  if (targets.length) await client.query("TRUNCATE TABLE " + targets.join(",") + " RESTART IDENTITY");
  const tableByName = new Map(schema.tables.map(table => [table.name, table]));
  for (const name of order.ordered) {
    const table = tableByName.get(name);
    const rows = snapshotTables.get(name).rows || [];
    const columns = table.columns.filter(column => column.generated === "NEVER");
    if (!rows.length) continue;
    if (!columns.length) throw new Error("La tabla " + name + " no tiene columnas restaurables.");
    const maxRowsPerInsert = Math.max(1, Math.floor(60000 / columns.length));
    const hasAlwaysIdentity = columns.some(column => column.identity);
    const selfReferences = snapshot.schema.foreignKeys.filter(fk =>
      fk.table === name && fk.referencesTable === name && !fk.deferrable
    );
    if (selfReferences.length && rows.length > maxRowsPerInsert) {
      throw new Error("La tabla " + name + " tiene referencias propias no diferibles y excede el tamaño seguro de inserción.");
    }
    for (let offset = 0; offset < rows.length; offset += maxRowsPerInsert) {
      const chunk = rows.slice(offset, offset + maxRowsPerInsert);
      const values = [];
      const tuples = chunk.map(row => {
        const restored = restoreValue(row);
        const placeholders = columns.map(column => {
          if (!Object.prototype.hasOwnProperty.call(restored, column.name)) {
            throw new Error("Falta la columna " + name + "." + column.name + " en el respaldo.");
          }
          values.push(restored[column.name]);
          return "$" + values.length;
        });
        return "(" + placeholders.join(",") + ")";
      });
      const sql = "INSERT INTO " + quoteIdentifier("public") + "." + quoteIdentifier(name) +
        " (" + columns.map(column => quoteIdentifier(column.name)).join(",") + ") " +
        (hasAlwaysIdentity ? "OVERRIDING SYSTEM VALUE " : "") +
        "VALUES " + tuples.join(",");
      await client.query(sql, values);
    }
  }
  for (const table of schema.tables) {
    for (const column of table.columns) {
      if (!column.identity && !/nextval\(/iu.test(column.defaultValue || "")) continue;
      const sequence = await client.query(
        "SELECT pg_get_serial_sequence($1,$2) AS sequence_name",
        ["public." + table.name, column.name],
      );
      const sequenceName = sequence.rows?.[0]?.sequence_name;
      if (!sequenceName) continue;
      const target = quoteIdentifier("public") + "." + quoteIdentifier(table.name);
      const col = quoteIdentifier(column.name);
      await client.query(
        "SELECT setval($1::regclass, GREATEST(COALESCE(MAX(" + col + "),1),1), COUNT(*) > 0) FROM " + target,
        [sequenceName],
      );
    }
  }
}

export async function restoreEncryptedDatabaseBackup({ database, bucket, encryptionKey, key }) {
  const client = requireDatabaseClient(database);
  const targetBucket = requireBucket(bucket);
  if (!String(encryptionKey || "").trim()) throw new Error("Falta configurar el secreto BACKUP_ENCRYPTION_KEY.");
  const objectKey = String(key || "");
  if (!/^__private_backups\/[0-9]{10,}-[0-9a-f-]{36}\.jbdbk$/u.test(objectKey)) {
    throw new TypeError("La referencia del respaldo no pertenece al almacén privado de Perfumería JB.");
  }
  const object = await targetBucket.get(objectKey);
  if (!object) throw new Error("No se encontró el objeto de respaldo en R2.");
  const envelopeBytes = new Uint8Array(await object.arrayBuffer());
  if (envelopeBytes.byteLength > MAX_BACKUP_BYTES * 2) throw new Error("El archivo de respaldo supera el límite permitido.");
  const snapshot = await decryptSnapshot(envelopeBytes, encryptionKey);
  const currentSchema = await readDatabaseSchema(client);
  if (snapshot.schema.fingerprint !== currentSchema.fingerprint) {
    throw new Error("El esquema de PostgreSQL cambió desde el respaldo. Restauración cancelada sin cambios.");
  }
  await withClientTransaction(client, async () => {
    const schemaInsideTransaction = await readDatabaseSchema(client);
    if (schemaInsideTransaction.fingerprint !== snapshot.schema.fingerprint) {
      throw new Error("El esquema cambió durante la validación. Restauración cancelada.");
    }
    await restoreRows(client, snapshot, schemaInsideTransaction);
  });
  return {
    key: objectKey,
    restoredAt: new Date().toISOString(),
    rowCount: snapshot.rowCount,
    tableCount: snapshot.schema.tables.length,
    schemaFingerprint: snapshot.schema.fingerprint,
  };
}
