export function groupBySupplier(lines) {
  return lines.reduce((groups, line) => {
    const supplier = line.supplier || 'Unassigned';
    if (!groups[supplier]) groups[supplier] = [];
    groups[supplier].push(line);
    return groups;
  }, Object.create(null));
}
