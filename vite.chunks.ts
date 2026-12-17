// Keep the generated XDR types and React runtime independently cacheable.
export const chunks = {
  output: {
    codeSplitting: {
      includeDependenciesRecursively: false,
      groups: [
        {
          name: 'react',
          test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
        },
        {
          name: 'codecs',
          test: /[\\/]xdr[\\/]values[\\/]|[\\/]js-xdr[\\/]/,
          priority: 10,
          includeDependenciesRecursively: true,
        },
        { name: 'stellar-xdr', test: /[\\/]xdr[\\/]/ },
      ],
    },
  },
}
