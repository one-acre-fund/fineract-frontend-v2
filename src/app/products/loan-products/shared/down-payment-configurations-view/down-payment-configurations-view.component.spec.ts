import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Dates } from 'app/core/utils/dates';
import { SettingsService } from 'app/settings/settings.service';
import { DownPaymentConfigurationsViewComponent } from './down-payment-configurations-view.component';

describe('DownPaymentConfigurationsViewComponent', () => {
  let fixture: ComponentFixture<DownPaymentConfigurationsViewComponent>;
  let component: DownPaymentConfigurationsViewComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), MatButtonModule, MatIconModule, NoopAnimationsModule],
      declarations: [DownPaymentConfigurationsViewComponent],
      providers: [
        { provide: Dates, useValue: { formatDate: (value: string) => `formatted ${value}` } },
        { provide: SettingsService, useValue: { dateFormat: 'dd MMMM yyyy' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DownPaymentConfigurationsViewComponent);
    component = fixture.componentInstance;
    component.configurations = [{
      name: 'Default', type: 'STATIC',
      offices: [{ officeId: 2, officeName: 'Country' }],
      periods: [{ bands: [{ minPrincipal: 0, maxPrincipal: null, calculationType: 'PERCENTAGE', amount: 10 }] }],
    }];
    component.officeTree = [{
      id: 2, name: 'Country', checked: false, children: [{
        id: 3, name: 'Region', checked: false, children: [{ id: 4, name: 'Site', checked: false }],
      }],
    }];
  });

  it('preserves the default flat view and rule formatting', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Country');
    expect(fixture.nativeElement.textContent).toContain('0 +: 10%');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(fixture.nativeElement.querySelector('.office-inheritance-note')).toBeNull();
  });

  it('renders the preview summary without concatenated offices, retaining names, types and all period bands', () => {
    component.showOffices = false;
    component.configurations.push({
      name: 'Central', type: 'DYNAMIC',
      offices: [{ officeId: 3, officeName: 'Region' }, { officeId: 4, officeName: 'Site' }],
      periods: [
        { fromDate: '2026-09-01', toDate: '2026-09-30',
          bands: [{ minPrincipal: 1, maxPrincipal: 40000, calculationType: 'PERCENTAGE', amount: 10 },
            { minPrincipal: 40001, maxPrincipal: null, calculationType: 'FLAT', amount: 15000 }] },
        { fromDate: '2026-10-01', toDate: '2026-10-31',
          bands: [{ minPrincipal: 1, maxPrincipal: null, calculationType: 'PERCENTAGE', amount: 11 }] },
      ],
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.down-payment-view-offices')).toBeNull();
    const items = fixture.nativeElement.querySelectorAll('.down-payment-view-item');
    expect(items.length).toBe(2);
    expect(items[0].querySelector('.down-payment-view-name').textContent).toContain('Default');
    expect(items[0].querySelector('li').textContent).toContain('0 +: 10%');
    expect(items[1].querySelector('.down-payment-view-name').textContent).toContain('Central');
    expect(items[1].querySelector('.down-payment-view-type').textContent).toContain('DYNAMIC');
    const periods = items[1].querySelectorAll('li');
    expect(periods.length).toBe(2);
    expect(periods[0].textContent).toContain('formatted 2026-09-01 - formatted 2026-09-30');
    expect(periods[0].textContent).toContain('1 - 40000: 10%; 40001 +: 15000');
    expect(periods[1].textContent).toContain('formatted 2026-10-01 - formatted 2026-10-31');
    expect(periods[1].textContent).toContain('1 +: 11%');
    component.showOffices = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.down-payment-view-offices').length).toBe(2);
  });

  it('starts collapsed and preserves expansion across live configuration updates', () => {
    component.hierarchical = true;
    fixture.detectChanges();
    const root: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(root.getAttribute('aria-expanded')).toBe('false');
    expect(root.getAttribute('aria-label')).toContain('Country');
    expect(root.textContent.trim()).toBe('chevron_right');
    expect(fixture.nativeElement.querySelector('.office-rules')).toBeNull();
    root.click();
    fixture.detectChanges();
    expect(root.getAttribute('aria-expanded')).toBe('true');
    expect(root.textContent.trim()).toBe('expand_more');
    expect(fixture.nativeElement.querySelector('.office-rules')).not.toBeNull();
    component.configurations = component.configurations.map(configuration => ({ ...configuration, name: 'Updated' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBe(root);
    expect(root.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Updated');
    root.click();
    fixture.detectChanges();
    expect(root.textContent.trim()).toBe('chevron_right');
    expect(fixture.nativeElement.querySelector('.office-rules')).toBeNull();
    expect(fixture.nativeElement.querySelector('.office-children')).toBeNull();
  });

  it('inherits rules and applies the nearest office override without hiding descendants', () => {
    component.configurations.push({
      name: 'Regional', type: 'DYNAMIC', offices: [{ officeId: 3, officeName: 'Region' }],
      periods: [{ fromDate: '2026-01-01', toDate: '2026-12-31',
        bands: [{ minPrincipal: 1, maxPrincipal: 100, calculationType: 'FLAT', amount: 20 }] }],
    });
    const root = component.officeNodes[0];
    expect(root.rules[0].name).toBe('Default');
    expect(root.children[0].rules[0].name).toBe('Regional');
    expect(root.children[0].children[0].rules[0].name).toBe('Regional');
    expect(root.children[0].displayRules[0].name).toBe('Regional');
    expect(root.children[0].children[0].displayRules).toEqual([]);
    expect(root.children[0].rules[0].periods[0]).toEqual({
      label: 'formatted 2026-01-01 - formatted 2026-12-31', bands: ['1 - 100: 20'],
    });
  });

  it('shows static bands inline and suppresses repeated assignments of the same configuration', () => {
    component.configurations[0].offices.push({ officeId: 3, officeName: 'Region' });
    component.hierarchical = true;
    component.expandedOffices = new Set([2, 3]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Site');
    expect(fixture.nativeElement.querySelectorAll('.office-rule').length).toBe(1);
    expect(component.officeNodes[0].children[0].displayRules).toEqual([]);
    const period = fixture.nativeElement.querySelector('.static-rule .office-period');
    expect(getComputedStyle(period).display).toBe('inline');
  });

  it('shows a distinct dynamic override once, retaining all its date periods and live updates', () => {
    component.configurations[0].type = 'DYNAMIC';
    component.configurations[0].periods[0].fromDate = '2026-01-01';
    component.configurations.push({
      name: 'Override', type: 'DYNAMIC', offices: [{ officeId: 3, officeName: 'Region' }],
      periods: [
        { fromDate: '2026-02-01', toDate: '2026-03-01', bands: [] },
        { fromDate: '2026-03-02', toDate: '2026-04-01', bands: [] },
      ],
    });
    component.hierarchical = true;
    component.expandedOffices = new Set([2, 3]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.office-rule').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.office-period').length).toBe(3);
    expect(fixture.nativeElement.querySelector('.office-leaf .office-rule')).toBeNull();
    expect(getComputedStyle(fixture.nativeElement.querySelector('.office-period')).display).toBe('block');
    component.configurations[1].periods[0].toDate = '2026-02-28';
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('formatted 2026-02-28');
  });

  it('keeps ancestors for navigation and prunes unrelated offices', () => {
    component.configurations[0].offices = [{ officeId: 4, officeName: 'Site' }];
    component.officeTree.push({ id: 8, name: 'Unrelated', checked: false });
    const nodes = component.officeNodes;
    expect(nodes.length).toBe(1);
    expect(nodes[0].rules).toEqual([]);
    expect(nodes[0].children[0].children[0].rules[0].name).toBe('Default');
  });

  it('retains configured offices when the tree is unavailable and uses IDs for unnamed offices', () => {
    component.officeTree = undefined;
    component.configurations[0].offices.push({ officeId: 9 });
    expect(component.officeNodes.map(node => node.name)).toEqual(['Country', '9']);
  });

  it('filters deleted configurations, periods and bands', () => {
    component.configurations.push({ markedForDeletion: true });
    component.configurations[0].periods.push({ markedForDeletion: true });
    component.configurations[0].periods[0].bands.push({ markedForDeletion: true });
    expect(component.rows.length).toBe(1);
    expect(component.officeNodes[0].rules[0].periods).toEqual([{ label: null, bands: ['0 +: 10%'] }]);
  });

  it('keeps multiple office mappings, duplicate names and every band and period', () => {
    component.configurations[0].offices.push({ officeId: 3, officeName: 'Country' });
    component.configurations[0].periods.push({
      fromDate: '2027-01-01', toDate: '2027-12-31',
      bands: [
        { minPrincipal: 0, maxPrincipal: 0, calculationType: 'FLAT', amount: 0 },
        { minPrincipal: 1, calculationType: 'PERCENTAGE', amount: 15 },
      ],
    });
    component.configurations.push({
      name: 'Conflicting unsaved rule', offices: [{ officeId: 3, officeName: 'Country' }],
    });
    const region = component.officeNodes[0].children[0];
    expect(region.id).toBe(3);
    expect(region.rules.length).toBe(2);
    expect(region.rules[0].periods[1].bands).toEqual(['0 - 0: 0', '1 +: 15%']);
  });

  it('preserves unassigned configurations and handles missing periods and bands', () => {
    component.configurations = [{ name: 'Unassigned', type: 'STATIC' }, {
      name: 'Empty bands', periods: [{ fromDate: '2026-01-01' }],
    }];
    component.hierarchical = true;
    fixture.detectChanges();
    expect(component.unassignedRows.length).toBe(2);
    expect(component.officeNodes).toEqual([]);
    expect(component.rows[1].periods).toEqual([{ label: 'formatted 2026-01-01 - ', bands: [] }]);
    const buttons = fixture.nativeElement.querySelectorAll('button');
    expect(buttons.length).toBe(2);
    expect(fixture.nativeElement.querySelector('.office-rule')).toBeNull();
    buttons[0].click();
    fixture.detectChanges();
    expect(buttons[0].getAttribute('aria-expanded')).toBe('true');
    expect(buttons[1].getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('.office-rule')).not.toBeNull();
    buttons[0].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.office-rule')).toBeNull();
  });

  it('preserves child expansion across parent collapse and leaves leaf offices without toggles', () => {
    component.hierarchical = true;
    fixture.detectChanges();
    const root = fixture.nativeElement.querySelector('button');
    root.click();
    fixture.detectChanges();
    const region = fixture.nativeElement.querySelectorAll('button')[1];
    expect(fixture.nativeElement.querySelector('.office-leaf')).toBeNull();
    region.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.office-leaf').textContent).toContain('Site');
    expect(fixture.nativeElement.querySelector('.office-leaf button')).toBeNull();
    root.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.office-leaf')).toBeNull();
    root.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('button')[1].getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.office-leaf')).not.toBeNull();
  });

  it('renders the empty state in either display mode', () => {
    component.configurations = undefined;
    [false, true].forEach(hierarchical => {
      component.hierarchical = hierarchical;
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('labels.oaf.downPaymentNoConfigurations');
      expect(component.officeNodes).toEqual([]);
      expect(fixture.nativeElement.querySelector('.office-inheritance-note')).toBeNull();
    });
  });
});
