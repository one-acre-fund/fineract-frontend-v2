import { of, throwError } from 'rxjs';

import { ViewLoanProductComponent } from './view-loan-product.component';

describe('ViewLoanProductComponent', () => {
  let loanProduct: any;
  let organizationService: jasmine.SpyObj<any>;

  const createComponent = () => new ViewLoanProductComponent(
    jasmine.createSpyObj('ProductsService', ['deleteLoanProduct']),
    organizationService,
    { data: of({ loanProduct }) } as any,
    jasmine.createSpyObj('Router', ['navigate']),
    { flatToHierarchy: jasmine.createSpy('flatToHierarchy') } as any,
    jasmine.createSpyObj('MatDialog', ['open'])
  );

  beforeEach(() => {
    loanProduct = {
      id: 12,
      countryId: 2,
      allowAttributeOverrides: {},
      offices: [],
      downPaymentConfigurations: [{ id: 7, offices: [{ officeId: 3, officeName: 'Region' }] }],
    };
    organizationService = jasmine.createSpyObj('OrganizationService', ['searchCountryById']);
  });

  it('loads the whole office hierarchy for the saved configuration viewer', () => {
    organizationService.searchCountryById.and.returnValue(of([
      { id: 2, name: 'Country', parentId: 1, status: true },
      { id: 3, name: 'Region', parentId: 2, status: true },
      { id: 4, name: 'Site', parentId: 3, status: true },
      { id: 5, name: 'Inactive', parentId: 3, status: false },
    ]));
    const component = createComponent();
    component.ngOnInit();

    expect(organizationService.searchCountryById).toHaveBeenCalledWith(2, false);
    expect(component.downPaymentOfficeTree).toEqual([{
      id: 2, name: 'Country', parentId: 1, checked: false,
      children: [{
        id: 3, name: 'Region', parentId: 2, checked: false,
        children: [{ id: 4, name: 'Site', parentId: 3, checked: false, children: [] }],
      }],
    }]);
  });

  it('keeps missing saved offices visible through the renderer fallback when hierarchy loading fails', () => {
    organizationService.searchCountryById.and.returnValue(throwError('unavailable'));
    const component = createComponent();
    component.ngOnInit();
    expect(component.downPaymentOfficeTree).toEqual([]);
  });

  it('does not request an office hierarchy when there are no down payment configurations', () => {
    loanProduct.downPaymentConfigurations = [];
    const component = createComponent();
    component.ngOnInit();
    expect(organizationService.searchCountryById).not.toHaveBeenCalled();
    expect(component.downPaymentOfficeTree).toBeUndefined();
  });
});
