'use strict';

const log = require('./log'),
  clayLog = require('clay-log'),
  fakeLog = jest.fn();

describe('services/log', () => {
  describe('init', () => {
    test('it returns if log instance is set', () => {
      const init = jest.spyOn(clayLog, 'init');

      log.setLogger(fakeLog);
      log.init();
      expect(init).not.toHaveBeenCalled();
    });

    test('it sets up clay-log with the name and version of the package when the file loads', () => {
      jest.isolateModules(() => {
        const isolatedClayLog = require('clay-log'),
          init = jest.spyOn(isolatedClayLog, 'init').mockReturnValue(undefined);

        jest.spyOn(isolatedClayLog, 'getLogger').mockReturnValue(fakeLog);
        require('./log');
        expect(init).toHaveBeenCalledTimes(1);
        expect(init).toHaveBeenCalledWith({ name: 'amphora-storage-postgres', meta: { version: require('../package.json').version } });
      });
    });
  });
});
