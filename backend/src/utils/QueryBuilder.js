/**
 * Safe Query Builder
 * Provides a safe way to build SQL queries with proper parameterization
 */
class QueryBuilder {
  constructor() {
    this.params = [];
    this.parts = [];
  }

  /**
   * Add a WHERE clause with safe parameterization
   */
  where(conditions) {
    if (!conditions || Object.keys(conditions).length === 0) {
      return this;
    }

    const clauses = [];
    for (const [key, value] of Object.entries(conditions)) {
      if (Array.isArray(value)) {
        // Handle IN clauses
        const placeholders = value.map(() => '?').join(',');
        clauses.push(`${key} IN (${placeholders})`);
        this.params.push(...value);
      } else if (value === null) {
        clauses.push(`${key} IS NULL`);
      } else if (typeof value === 'object' && value.operator) {
        // Handle operators like >, <, >=, <=, LIKE
        clauses.push(`${key} ${value.operator} ?`);
        this.params.push(value.value);
      } else {
        clauses.push(`${key} = ?`);
        this.params.push(value);
      }
    }

    this.parts.push(`WHERE ${clauses.join(' AND ')}`);
    return this;
  }

  /**
   * Add ORDER BY clause
   */
  orderBy(columns) {
    if (!columns) return this;

    const orderClauses = Array.isArray(columns) ? columns : [columns];
    this.parts.push(`ORDER BY ${orderClauses.join(', ')}`);
    return this;
  }

  /**
   * Add LIMIT clause
   */
  limit(count) {
    if (count !== undefined) {
      this.parts.push('LIMIT ?');
      this.params.push(count);
    }
    return this;
  }

  /**
   * Add OFFSET clause
   */
  offset(count) {
    if (count !== undefined) {
      this.parts.push('OFFSET ?');
      this.params.push(count);
    }
    return this;
  }

  /**
   * Build INSERT query
   */
  insert(table, data) {
    const columns = Object.keys(data);
    const values = Object.values(data);
    const placeholders = new Array(values.length).fill('?').join(', ');

    this.parts = [
      `INSERT INTO ${table}`,
      `(${columns.join(', ')})`,
      `VALUES (${placeholders})`
    ];
    this.params = values;

    return this;
  }

  /**
   * Build UPDATE query
   */
  update(table, data) {
    const setClause = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');

    this.parts = [
      `UPDATE ${table}`,
      `SET ${setClause}`
    ];
    this.params = Object.values(data);

    return this;
  }

  /**
   * Build DELETE query
   */
  delete(table) {
    this.parts = [`DELETE FROM ${table}`];
    return this;
  }

  /**
   * Build SELECT query
   */
  select(table, columns = '*') {
    const columnList = Array.isArray(columns) ? columns.join(', ') : columns;
    this.parts = [`SELECT ${columnList} FROM ${table}`];
    return this;
  }

  /**
   * Add JOIN clause
   */
  join(table, conditions, type = 'INNER') {
    const clauses = Object.entries(conditions).map(([key, value]) => {
      if (typeof value === 'object' && value.raw) {
        // Allow raw JOIN conditions when needed
        return key;
      }
      return `${key} = ${value}`;
    });

    this.parts.push(`${type} JOIN ${table} ON ${clauses.join(' AND ')}`);
    return this;
  }

  /**
   * Build final query
   */
  build() {
    return {
      sql: this.parts.join(' '),
      params: this.params
    };
  }

  /**
   * Escape identifiers (table names, column names)
   * Note: This is for identifiers only, not values (use parameters for values)
   */
  static escapeIdentifier(str) {
    if (typeof str !== 'string') {
      throw new Error('Identifier must be a string');
    }
    return `\`${str.replace(/`/g, '``')}\``;
  }

  /**
   * Validate sort column to prevent injection
   */
  static validateSortColumn(column, allowedColumns) {
    if (!allowedColumns.includes(column)) {
      throw new Error('Invalid sort column');
    }
    return column;
  }

  /**
   * Create a safe LIKE pattern
   */
  static escapeLikePattern(str) {
    return str.replace(/[%_]/g, char => `\\${char}`);
  }
}

module.exports = QueryBuilder;