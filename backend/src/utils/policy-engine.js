function hasRole(roles, name) {
  return roles.some((r) => r.toLowerCase() === name.toLowerCase())
}

function canSelectList(roles, userTiendaId) {
  if (hasRole(roles, 'Admin') || hasRole(roles, 'Auditor')) return { all: true }
  if (hasRole(roles, 'Gerente') || hasRole(roles, 'Empleado')) {
    return { tiendaId: userTiendaId }
  }
  return { none: true }
}

function canInsert(roles, body, userTiendaId) {
  const b = body || {}
  if (hasRole(roles, 'Auditor')) {
    return { ok: false, reason: 'Auditor sin permiso de creación' }
  }
  if (hasRole(roles, 'Admin')) return { ok: true }

  if (hasRole(roles, 'Gerente')) {
    if (Number(b.tienda_id) !== Number(userTiendaId)) {
      return { ok: false, reason: 'Gerente solo crea en su tienda' }
    }
    return { ok: true }
  }

  if (hasRole(roles, 'Empleado')) {
    if (Number(b.tienda_id) !== Number(userTiendaId)) {
      return { ok: false, reason: 'Empleado solo crea en su tienda' }
    }
    if (b.es_premium) {
      return { ok: false, reason: 'Empleado no puede crear productos premium' }
    }
    return { ok: true }
  }

  return { ok: false, reason: 'Sin permiso' }
}

function canUpdate(roles, product, patch, userTiendaId) {
  const p = product
  const keys = Object.keys(patch || {}).filter((k) => patch[k] !== undefined)

  if (hasRole(roles, 'Auditor')) {
    return { ok: false, reason: 'Auditor solo lectura' }
  }
  if (hasRole(roles, 'Admin')) return { ok: true }

  if (hasRole(roles, 'Gerente')) {
    if (Number(p.tienda_id) !== Number(userTiendaId)) {
      return { ok: false, reason: 'Solo productos de su tienda' }
    }
    if (keys.includes('categoria')) {
      return { ok: false, reason: 'Gerente no puede modificar categoría' }
    }
    return { ok: true }
  }

  if (hasRole(roles, 'Empleado')) {
    if (Number(p.tienda_id) !== Number(userTiendaId)) {
      return { ok: false, reason: 'Solo productos de su tienda' }
    }
    const allowed = keys.every((k) => k === 'stock')
    if (!allowed) {
      return { ok: false, reason: 'Empleado solo puede actualizar stock' }
    }
    return { ok: true }
  }

  return { ok: false, reason: 'Sin permiso' }
}

function canDelete(roles, product, userTiendaId) {
  const p = product
  if (hasRole(roles, 'Auditor')) {
    return { ok: false, reason: 'Auditor no puede eliminar' }
  }
  if (hasRole(roles, 'Empleado')) {
    return { ok: false, reason: 'Empleados no pueden eliminar productos' }
  }
  if (hasRole(roles, 'Admin')) return { ok: true }

  if (hasRole(roles, 'Gerente')) {
    if (Number(p.tienda_id) !== Number(userTiendaId)) {
      return { ok: false, reason: 'Solo productos de su tienda' }
    }
    if (p.es_premium) {
      return { ok: false, reason: 'No puede eliminar productos premium' }
    }
    return { ok: true }
  }

  return { ok: false, reason: 'Sin permiso' }
}

module.exports = {
  hasRole,
  canSelectList,
  canInsert,
  canUpdate,
  canDelete,
}
