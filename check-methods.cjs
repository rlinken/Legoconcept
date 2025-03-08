console.log('Looking at client properties:'); const { Client } = require('bricklink-api'); const client = new Client({}); console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(client)));
