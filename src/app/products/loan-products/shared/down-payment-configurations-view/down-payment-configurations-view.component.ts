import { Component, Input } from '@angular/core';

import { Dates } from 'app/core/utils/dates';
import { SettingsService } from 'app/settings/settings.service';
import { OfficeTreeNode } from 'app/shared/office-tree-view/office-tree-node';

interface ConfigurationRow {
  name: string;
  type: string;
  offices: string[];
  periods: { label: string; bands: string[] }[];
}

interface OfficeRuleNode {
  id: number;
  name: string;
  rules: ConfigurationRow[];
  displayRules: ConfigurationRow[];
  children: OfficeRuleNode[];
}

/**
 * Shows a loan product's down payment configurations read only, wherever the product is displayed rather than edited:
 * the preview of a product being created, the qualification rules of a saved one, and the qualification rules step.
 */
@Component({
  selector: 'mifosx-down-payment-configurations-view',
  templateUrl: './down-payment-configurations-view.component.html',
  styleUrls: ['./down-payment-configurations-view.component.scss'],
})
export class DownPaymentConfigurationsViewComponent {
  /** Configurations as the loan product API returns them, or as the down payment step summarises what was entered */
  @Input() configurations: any[];
  @Input() hierarchical = false;
  @Input() showOffices = true;
  @Input() officeTree: OfficeTreeNode[] = [];
  expandedOffices = new Set<number>();
  expandedUnassignedRows = new Set<number>();

  constructor(private dateUtils: Dates, private settingsService: SettingsService) {}

  get rows(): ConfigurationRow[] {
    return (this.configurations || []).filter((configuration) => !configuration.markedForDeletion).map((configuration) => ({
      name: configuration.name,
      type: configuration.type,
      offices: (configuration.offices || []).map((office: any) => office.officeName).filter((name: string) => !!name),
      periods: (configuration.periods || [])
        .filter((period: any) => !period.markedForDeletion)
        .map((period: any) => ({
          label: this.periodLabel(period),
          bands: (period.bands || []).filter((band: any) => !band.markedForDeletion).map((band: any) => this.bandLabel(band)),
        })),
    }));
  }

  get officeNodes(): OfficeRuleNode[] {
    const configurations = (this.configurations || []).filter((configuration) => !configuration.markedForDeletion);
    const rows = this.rows;
    const rulesByOffice = new Map<number, ConfigurationRow[]>();
    const namesByOffice = new Map<number, string>();
    configurations.forEach((configuration, index) => {
      (configuration.offices || []).forEach((office: { officeId: number; officeName: string }) => {
        rulesByOffice.set(office.officeId, [...(rulesByOffice.get(office.officeId) || []), rows[index]]);
        namesByOffice.set(office.officeId, office.officeName || String(office.officeId));
      });
    });
    const visited = new Set<number>();
    const build = (offices: OfficeTreeNode[], inherited: ConfigurationRow[]): OfficeRuleNode[] =>
      offices.reduce((nodes: OfficeRuleNode[], office) => {
        visited.add(office.id);
        const rules = rulesByOffice.get(office.id) || inherited;
        const children = build(office.children || [], rules);
        if (rules.length || children.length) {
          nodes.push({
            id: office.id, name: office.name, rules,
            displayRules: rules.filter(rule => !inherited.includes(rule)), children,
          });
        }
        return nodes;
      }, []);
    const roots = build(this.officeTree || [], []);
    // Keep saved offices visible even while the hierarchy is loading or no longer contains them.
    rulesByOffice.forEach((rules, id) => {
      if (!visited.has(id)) {
        roots.push({ id, name: namesByOffice.get(id), rules, displayRules: rules, children: [] });
      }
    });
    return roots;
  }

  get unassignedRows(): ConfigurationRow[] {
    const configurations = (this.configurations || []).filter((configuration) => !configuration.markedForDeletion);
    return this.rows.filter((_, index) => !(configurations[index].offices || []).length);
  }

  trackOffice(_: number, node: OfficeRuleNode): number {
    return node.id;
  }

  trackUnassignedRow(index: number): number {
    return index;
  }

  toggleExpansion(expanded: Set<number>, id: number): void {
    if (expanded.has(id)) {
      expanded.delete(id);
    } else {
      expanded.add(id);
    }
  }

  /** A STATIC configuration's only period has no dates: it covers all the time */
  private periodLabel(period: any): string {
    if (!period.fromDate && !period.toDate) {
      return null;
    }
    return `${this.date(period.fromDate)} - ${this.date(period.toDate)}`;
  }

  /** e.g. '0 - 10,000: 10%' or '10,001 and above: 1500' */
  private bandLabel(band: any): string {
    const range =
      band.maxPrincipal === null || band.maxPrincipal === undefined
        ? `${band.minPrincipal} +`
        : `${band.minPrincipal} - ${band.maxPrincipal}`;
    const amount = band.calculationType === 'PERCENTAGE' ? `${band.amount}%` : `${band.amount}`;
    return `${range}: ${amount}`;
  }

  private date(value: any): string {
    return value ? this.dateUtils.formatDate(value, this.settingsService.dateFormat) : '';
  }
}
