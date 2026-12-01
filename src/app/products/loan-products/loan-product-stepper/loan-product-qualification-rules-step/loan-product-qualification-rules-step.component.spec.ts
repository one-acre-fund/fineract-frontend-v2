import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { FlexLayoutModule } from '@angular/flex-layout';
import { Dates } from 'app/core/utils/dates';
import { ProductsService } from 'app/products/products.service';
import { SettingsService } from 'app/settings/settings.service';
import { DownPaymentConfigurationsViewComponent } from '../../shared/down-payment-configurations-view/down-payment-configurations-view.component';

import { LoanProductQualificationRulesStepComponent } from './loan-product-qualification-rules-step.component';

describe('LoanProductQualificationRulesStepComponent', () => {
  let component: LoanProductQualificationRulesStepComponent;
  let fixture: ComponentFixture<LoanProductQualificationRulesStepComponent>;
  let router: { url: string };

  beforeEach(async () => {
    router = { url: '/products/loan-products/451/edit' };
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, FlexLayoutModule, MatInputModule, MatSelectModule, MatButtonModule, MatIconModule,
        NoopAnimationsModule, TranslateModule.forRoot()],
      declarations: [LoanProductQualificationRulesStepComponent, DownPaymentConfigurationsViewComponent],
      providers: [
        { provide: ProductsService, useValue: { loanTypeId: of(1) } },
        { provide: Router, useValue: router },
        { provide: Dates, useValue: { formatDate: (value: string) => value } },
        { provide: SettingsService, useValue: { dateFormat: 'dd MMMM yyyy' } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(LoanProductQualificationRulesStepComponent);
    component = fixture.componentInstance;
    component.loanProductsTemplate = { repaymentFrequencyTypeOptions: [] };
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('forwards the hierarchy and live configurations to the read-only renderer', () => {
    component.officeTree = [{ id: 2, name: 'Country', checked: false }];
    component.downPaymentConfigurations = [{
      name: 'Default', type: 'STATIC', offices: [{ officeId: 2, officeName: 'Country' }], periods: [],
    }];
    fixture.detectChanges();
    const view = fixture.debugElement.query(By.directive(DownPaymentConfigurationsViewComponent)).componentInstance;
    expect(view.hierarchical).toBe(true);
    expect(view.officeTree).toBe(component.officeTree);
    expect(view.configurations).toBe(component.downPaymentConfigurations);
    expect(fixture.nativeElement.querySelector('.office-row button').getAttribute('aria-expanded')).toBe('false');
    component.downPaymentConfigurations = [{ ...component.downPaymentConfigurations[0], name: 'Changed' }];
    fixture.detectChanges();
    expect(view.officeNodes[0].rules[0].name).toBe('Changed');
  });

  it('keeps the existing flat display when no hierarchy is supplied', () => {
    fixture.detectChanges();
    const view = fixture.debugElement.query(By.directive(DownPaymentConfigurationsViewComponent)).componentInstance;
    expect(view.hierarchical).toBe(false);
    expect(fixture.nativeElement.querySelector('.office-inheritance-note')).toBeNull();
  });

  it('places the persistent inheritance note under the left-hand label, outside the office tree', () => {
    component.officeTree = [{ id: 2, name: 'Country', checked: false }];
    component.downPaymentConfigurations = [{ name: 'Default', type: 'STATIC', offices: [{ officeId: 2 }] }];
    fixture.detectChanges();
    const note: HTMLElement = fixture.nativeElement.querySelector('.down-payment-description .office-inheritance-note');
    expect(note.textContent).toContain('labels.oaf.downPaymentOfficeInheritanceNote');
    expect(note.querySelector('mat-icon').getAttribute('aria-hidden')).toBe('true');
    expect(fixture.nativeElement.querySelector('mifosx-down-payment-configurations-view .office-inheritance-note')).toBeNull();
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector('.office-row button');
    [true, false].forEach(() => {
      toggle.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.office-inheritance-note')).toBe(note);
      expect(getComputedStyle(note).display).not.toBe('none');
    });
    component.downPaymentConfigurations = [{ markedForDeletion: true }];
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.office-inheritance-note')).toBeNull();
    component.downPaymentConfigurations = [];
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.office-inheritance-note')).toBeNull();
  });

  it('preserves saved group qualification fields and their submitted values', () => {
    component.loanProductsTemplate = {
      loanType: { id: 2 }, repaymentFrequencyTypeOptions: [{ id: 1, value: 'Days' }],
      qualificationRules: {
        minimumQualifiedMembers: 3, newJoinerWindowsAfterQualification: 4,
        newJoinerWindowsAfterQualificationFrequency: { id: 1 }, orderPickupWindowsAfterQualification: 5,
        orderPickupWindowsAfterQualificationFrequency: { id: 1 },
      },
    };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('input').length).toBe(3);
    expect(component.loanProductQualificationRule.qualificationRules).toEqual({
      minimumQualifiedMembers: 3, newJoinerWindowsAfterQualification: 4,
      newJoinerWindowsAfterQualificationFrequency: 1, orderPickupWindowsAfterQualification: 5,
      orderPickupWindowsAfterQualificationFrequency: 1,
    });
  });

  it('retains the create flow and shows group fields for a newly selected group loan', () => {
    router.url = '/products/loan-products/create';
    component.loanTypeId = 2;
    fixture.detectChanges();
    expect(component.loanProductQualificationRule.qualificationRules.minimumQualifiedMembers).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('input').length).toBe(3);
  });
});
